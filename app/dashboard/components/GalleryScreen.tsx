"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import type { KeyboardEvent, MouseEvent } from "react";
import {
  Check,
  CheckSquare,
  Download,
  EyeOff,
  Grid3x3,
  ImagePlus,
  LayoutGrid,
  Play,
  Search,
  Tag,
  Trash2,
  Video,
  X,
} from "lucide-react";
import type { User } from "firebase/auth";
import {
  addDoc,
  collection,
  deleteDoc,
  deleteField,
  doc,
  onSnapshot,
  orderBy,
  query,
  updateDoc,
} from "firebase/firestore";
import { db } from "@/lib/firebase";
import { getGalleryItemProjectSlugs } from "@/lib/gallery";
import type { GalleryItem, GalleryItemType } from "@/types";
import AddGalleryItemModal from "./AddGalleryItemModal";
import DeleteConfirmationModal from "./DeleteConfirmationModal";
import GalleryPreviewModal from "./GalleryPreviewModal";
import GalleryProjectChecklist from "./GalleryProjectChecklist";
import PageHeader from "./PageHeader";
import { GALLERY_PROJECT_OPTIONS, getGalleryProjectTitle } from "./galleryProjectOptions";
import {
  GALLERY_TYPE_LABELS,
  formatDuration,
  formatGalleryDate,
  formatGalleryMonth,
  getGalleryDownloadUrl,
  getGalleryFileName,
  getGalleryMonthKey,
  getGalleryThumbnailUrl,
} from "./galleryMedia";

// Waits this long after the last gallery change before asking the server to refresh the public
// pages, so a queue of uploads (or a bulk delete) triggers one refresh, not one per item.
const REVALIDATE_DELAY_MS = 1500;

// "all" shows everything, "" shows untagged (general) items, anything else is a project slug.
const ALL_PROJECTS = "all";
// Filter value for items hidden from the public main gallery slider.
const HIDDEN_FROM_MAIN = "hidden-from-main";

type TypeFilter = "all" | GalleryItemType;
type SortOrder = "newest" | "oldest";
type ThumbSize = "small" | "large";

// The grid renders this many items at a time ("Show more" adds another batch), so the page stays
// quick however large the gallery grows. Search, filters and "Select all" still cover every item.
const RENDER_BATCH = 60;
const THUMB_SIZE_STORAGE_KEY = "admin-gallery-thumb-size";

const GRID_CLASSES: Record<ThumbSize, string> = {
  small: "grid-cols-3 xs:grid-cols-4 sm:grid-cols-5 md:grid-cols-6 lg:grid-cols-8 xl:grid-cols-10 gap-2 xs:gap-3",
  large: "grid-cols-2 sm:grid-cols-3 md:grid-cols-4 xl:grid-cols-5 gap-3 xs:gap-4",
};

// One hidden link click per file, spaced out so the browser treats them as separate downloads
// (it may ask once to allow multiple downloads from this site).
const downloadItems = (targets: GalleryItem[]) => {
  targets.forEach((item, i) => {
    setTimeout(() => {
      const link = document.createElement("a");
      link.href = getGalleryDownloadUrl(item.url);
      link.rel = "noopener";
      document.body.appendChild(link);
      link.click();
      link.remove();
    }, i * 500);
  });
};

// Everything the search box matches against: caption, project names, type, file format and
// name, and the upload date written out ("4 Dec 2026", "December 2026").
const getSearchText = (item: GalleryItem) =>
  [
    item.caption,
    ...getGalleryItemProjectSlugs(item).map((slug) => getGalleryProjectTitle(slug) ?? slug),
    getGalleryItemProjectSlugs(item).length === 0 ? "general" : null,
    GALLERY_TYPE_LABELS[item.type],
    item.format,
    getGalleryFileName(item),
    item.youtubeId,
    formatGalleryDate(item.createdAt),
    formatGalleryMonth(item.createdAt),
  ]
    .filter(Boolean)
    .join(" ")
    .toLowerCase();

// Small Cloudinary/YouTube thumbnail, falling back to the original file if the resized copy
// can't be loaded (and to an icon for a video, whose original isn't an image).
const GalleryThumb = ({ item, size }: { item: GalleryItem; size: number }) => {
  const [failed, setFailed] = useState(false);
  if (failed && item.type === "video") {
    return (
      <div className="w-full h-full flex items-center justify-center bg-gray-800 text-gray-300">
        <Video size={24} />
      </div>
    );
  }
  return (
    // eslint-disable-next-line @next/next/no-img-element -- admin-only preview grid, not worth next/image here
    <img
      src={failed ? item.url : getGalleryThumbnailUrl(item, size)}
      onError={() => setFailed(true)}
      alt={item.caption ?? ""}
      className="w-full h-full object-cover"
      loading="lazy"
    />
  );
};

interface GalleryScreenProps {
  user: User;
}

const GalleryScreen = ({ user }: GalleryScreenProps) => {
  const [items, setItems] = useState<GalleryItem[]>([]);
  const [showAddModal, setShowAddModal] = useState(false);
  // One array for both the single trash button ([item]) and bulk delete (the selection).
  const [deleteTargets, setDeleteTargets] = useState<GalleryItem[]>([]);
  const [isDeleting, setIsDeleting] = useState(false);
  const [deleteProgress, setDeleteProgress] = useState(0);
  const [selectMode, setSelectMode] = useState(false);
  const [selectedIds, setSelectedIds] = useState<Set<string>>(new Set());
  const [projectFilter, setProjectFilter] = useState(ALL_PROJECTS);
  const [typeFilter, setTypeFilter] = useState<TypeFilter>("all");
  const [search, setSearch] = useState("");
  const [sortOrder, setSortOrder] = useState<SortOrder>("newest");
  const [thumbSize, setThumbSize] = useState<ThumbSize>("small");
  const [renderLimit, setRenderLimit] = useState(RENDER_BATCH);
  // Tracked by id, not index, so the popup stays on the same item while the list changes.
  const [previewId, setPreviewId] = useState<string | null>(null);
  const [assignTarget, setAssignTarget] = useState<GalleryItem | null>(null);
  const [assignSlugs, setAssignSlugs] = useState<string[]>([]);
  const [assignInMain, setAssignInMain] = useState(true);
  const [isAssigning, setIsAssigning] = useState(false);
  const revalidateTimer = useRef<ReturnType<typeof setTimeout> | null>(null);
  // Anchor for shift-click range selection.
  const lastSelectedId = useRef<string | null>(null);

  // The public gallery pages are ISR-cached for up to 5 minutes; this makes a change show up on
  // the next visit instead. Best effort: if it fails, the pages still refresh on their own.
  const refreshPublicPages = useCallback(() => {
    if (revalidateTimer.current) clearTimeout(revalidateTimer.current);
    revalidateTimer.current = setTimeout(async () => {
      revalidateTimer.current = null;
      try {
        const idToken = await user.getIdToken();
        await fetch("/api/gallery/revalidate", {
          method: "POST",
          headers: { Authorization: `Bearer ${idToken}` },
        });
      } catch (error) {
        console.error("Failed to refresh public gallery pages:", error);
      }
    }, REVALIDATE_DELAY_MS);
  }, [user]);

  useEffect(() => {
    const saved = localStorage.getItem(THUMB_SIZE_STORAGE_KEY);
    if (saved === "small" || saved === "large") setThumbSize(saved);
  }, []);

  const changeThumbSize = (size: ThumbSize) => {
    setThumbSize(size);
    localStorage.setItem(THUMB_SIZE_STORAGE_KEY, size);
  };

  const projectFilteredItems = useMemo(
    () =>
      projectFilter === ALL_PROJECTS
        ? items
        : projectFilter === HIDDEN_FROM_MAIN
          ? items.filter((item) => item.hideFromMainGallery)
          : items.filter((item) => {
              const slugs = getGalleryItemProjectSlugs(item);
              return projectFilter === "" ? slugs.length === 0 : slugs.includes(projectFilter);
            }),
    [items, projectFilter]
  );

  const typeCounts = useMemo(() => {
    const counts: Record<GalleryItemType, number> = { image: 0, video: 0, youtube: 0 };
    projectFilteredItems.forEach((item) => counts[item.type]++);
    return counts;
  }, [projectFilteredItems]);

  // Every item matching the current filters, in display order. Select all, bulk actions and the
  // popup's prev/next all work on this full list, not just the rendered batch.
  const visibleItems = useMemo(() => {
    const words = search.trim().toLowerCase().split(/\s+/).filter(Boolean);
    const filtered = projectFilteredItems.filter((item) => {
      if (typeFilter !== "all" && item.type !== typeFilter) return false;
      if (words.length === 0) return true;
      const text = getSearchText(item);
      return words.every((word) => text.includes(word));
    });
    // The snapshot is already newest first.
    return sortOrder === "oldest" ? [...filtered].reverse() : filtered;
  }, [projectFilteredItems, typeFilter, search, sortOrder]);

  const renderedItems = visibleItems.slice(0, renderLimit);

  // Month sections for the rendered batch. Counts come from the full filtered list, so a month
  // split by "Show more" still shows its real total.
  const monthCounts = useMemo(() => {
    const counts = new Map<string, number>();
    visibleItems.forEach((item) => {
      const key = getGalleryMonthKey(item.createdAt);
      counts.set(key, (counts.get(key) ?? 0) + 1);
    });
    return counts;
  }, [visibleItems]);

  const monthGroups: { key: string; label: string; items: GalleryItem[] }[] = [];
  renderedItems.forEach((item) => {
    const key = getGalleryMonthKey(item.createdAt);
    const last = monthGroups[monthGroups.length - 1];
    if (last?.key === key) last.items.push(item);
    else monthGroups.push({ key, label: formatGalleryMonth(item.createdAt), items: [item] });
  });

  const filtersActive = projectFilter !== ALL_PROJECTS || typeFilter !== "all" || search.trim() !== "";

  // Any filter change clears the selection, so "Delete selected" can't reach items the new
  // filter hides, and starts the grid again from its first batch.
  const resetView = () => {
    setSelectedIds(new Set());
    lastSelectedId.current = null;
    setRenderLimit(RENDER_BATCH);
  };

  const clearFilters = () => {
    setProjectFilter(ALL_PROJECTS);
    setTypeFilter("all");
    setSearch("");
    resetView();
  };

  const previewIndex = previewId ? visibleItems.findIndex((item) => item.id === previewId) : -1;

  // Closes the popup if its item disappears some other way (filter change, deleted elsewhere).
  useEffect(() => {
    if (previewId && previewIndex === -1) setPreviewId(null);
  }, [previewId, previewIndex]);

  // Memoized so AddGalleryItemModal's open-time reset effect sees a stable array.
  const uploadDefaultSlugs = useMemo(
    () => (projectFilter === ALL_PROJECTS || projectFilter === "" || projectFilter === HIDDEN_FROM_MAIN ? [] : [projectFilter]),
    [projectFilter]
  );

  useEffect(() => {
    const unsubscribe = onSnapshot(
      query(collection(db, "gallery"), orderBy("createdAt", "desc")),
      (snapshot) => {
        setItems(snapshot.docs.map((docSnap) => ({ id: docSnap.id, ...docSnap.data() }) as GalleryItem));
      },
      (error) => {
        console.error("Error listening to gallery collection:", error);
      }
    );
    return () => unsubscribe();
  }, []);

  // Closing the modal is the modal's own job now that it can upload multiple files in one
  // queue (see AddGalleryItemModal) — closing it here after the first file's Firestore write
  // would hide the progress of every file after it.
  const handleUploaded = async (item: Omit<GalleryItem, "id">) => {
    await addDoc(collection(db, "gallery"), item);
    refreshPublicPages();
  };

  const openAssign = (item: GalleryItem) => {
    setAssignTarget(item);
    setAssignSlugs(getGalleryItemProjectSlugs(item));
    setAssignInMain(!item.hideFromMainGallery);
  };

  // No projects removes the field entirely (deleteField) rather than storing an empty array, so
  // general items stay shaped exactly like ones uploaded without a project. Always deletes the
  // legacy projectSlug field too, converting old single-project items to the new shape.
  const handleAssignConfirm = async () => {
    if (!assignTarget) return;
    setIsAssigning(true);
    try {
      await updateDoc(doc(db, "gallery", assignTarget.id), {
        projectSlugs: assignSlugs.length > 0 ? assignSlugs : deleteField(),
        projectSlug: deleteField(),
        hideFromMainGallery: assignInMain ? deleteField() : true,
      });
      refreshPublicPages();
      setAssignTarget(null);
    } catch (error) {
      alert("Failed to update project: " + (error as Error).message);
    } finally {
      setIsAssigning(false);
    }
  };

  const exitSelectMode = () => {
    setSelectMode(false);
    setSelectedIds(new Set());
    lastSelectedId.current = null;
  };

  // Shift-click selects everything between the last clicked item and this one.
  const toggleSelected = (id: string, extendRange: boolean) => {
    const anchorIndex = lastSelectedId.current ? visibleItems.findIndex((item) => item.id === lastSelectedId.current) : -1;
    const targetIndex = visibleItems.findIndex((item) => item.id === id);
    setSelectedIds((prev) => {
      const next = new Set(prev);
      if (extendRange && anchorIndex !== -1 && targetIndex !== -1) {
        const [from, to] = anchorIndex < targetIndex ? [anchorIndex, targetIndex] : [targetIndex, anchorIndex];
        visibleItems.slice(from, to + 1).forEach((item) => next.add(item.id));
      } else if (next.has(id)) {
        next.delete(id);
      } else {
        next.add(id);
      }
      return next;
    });
    lastSelectedId.current = id;
  };

  const setGroupSelected = (groupItems: GalleryItem[], selected: boolean) => {
    setSelectedIds((prev) => {
      const next = new Set(prev);
      groupItems.forEach((item) => (selected ? next.add(item.id) : next.delete(item.id)));
      return next;
    });
  };

  const allVisibleSelected = visibleItems.length > 0 && visibleItems.every((item) => selectedIds.has(item.id));

  const toggleSelectAllVisible = () => setGroupSelected(visibleItems, !allVisibleSelected);

  const handleCardActivate = (item: GalleryItem, event: MouseEvent | KeyboardEvent) => {
    if (selectMode) toggleSelected(item.id, event.shiftKey);
    else setPreviewId(item.id);
  };

  const deleteOne = async (item: GalleryItem, idToken: string) => {
    // YouTube links have no Cloudinary asset, only the Firestore doc.
    if (item.type === "youtube") {
      await deleteDoc(doc(db, "gallery", item.id));
      return;
    }
    const res = await fetch("/api/gallery/delete", {
      method: "POST",
      headers: { "Content-Type": "application/json", Authorization: `Bearer ${idToken}` },
      body: JSON.stringify({ publicId: item.publicId, type: item.type }),
    });
    if (!res.ok) throw new Error("Failed to delete asset");
    await deleteDoc(doc(db, "gallery", item.id));
  };

  // Sequential rather than Promise.all so a large selection doesn't fire dozens of concurrent
  // Cloudinary destroys, and so the confirmation modal can show "n of total" progress. Items
  // that fail stay selected so the admin can retry just those.
  const handleDeleteConfirm = async () => {
    if (deleteTargets.length === 0 || isDeleting) return;
    setIsDeleting(true);
    setDeleteProgress(0);
    const failed: GalleryItem[] = [];
    // If the popup is showing an item being deleted, move it on to the next surviving one
    // (or the previous one at the end of the list) instead of closing it.
    const targetIds = new Set(deleteTargets.map((item) => item.id));
    const nextPreviewId =
      previewId && targetIds.has(previewId)
        ? (visibleItems.slice(previewIndex + 1).find((item) => !targetIds.has(item.id)) ??
            visibleItems.slice(0, previewIndex).reverse().find((item) => !targetIds.has(item.id)))?.id ?? null
        : previewId;
    try {
      const idToken = await user.getIdToken();
      for (const item of deleteTargets) {
        try {
          await deleteOne(item, idToken);
        } catch (error) {
          console.error(`Failed to delete gallery item ${item.id}:`, error);
          failed.push(item);
        }
        setDeleteProgress((n) => n + 1);
      }
    } catch (error) {
      // Only getIdToken can land here (per-item errors are caught inside the loop), so nothing was deleted.
      console.error("Failed to get ID token:", error);
      failed.push(...deleteTargets);
    } finally {
      if (failed.length < deleteTargets.length) refreshPublicPages();
      if (!failed.some((item) => item.id === previewId)) setPreviewId(nextPreviewId);
      setIsDeleting(false);
      setDeleteTargets([]);
      setSelectedIds((prev) => {
        const next = new Set(prev);
        deleteTargets.forEach((item) => next.delete(item.id));
        failed.forEach((item) => next.add(item.id));
        return next;
      });
    }
    if (failed.length > 0) {
      alert(`Failed to delete ${failed.length} of ${deleteTargets.length} item(s). They are still selected — try again.`);
    } else if (selectMode) {
      exitSelectMode();
    }
  };

  const selectClass =
    "p-2 border border-gray-300 rounded-lg text-sm bg-white focus:ring-2 focus:ring-emerald-500 focus:outline-none";
  const thumbPixels = thumbSize === "small" ? 320 : 480;

  return (
    <>
      <PageHeader
        title="Gallery"
        description="Photos and videos shown on the website. Click any item to preview it."
        actions={
          <button
            onClick={() => setShowAddModal(true)}
            className="w-full sm:w-auto flex items-center justify-center gap-2 bg-emerald-700 text-white px-4 py-2.5 rounded-lg font-medium hover:bg-emerald-800 transition-colors"
          >
            <ImagePlus size={16} />
            Add Media
          </button>
        }
      />

      <div>
        {/* Find: search + filters + view */}
        <div className="mb-3 bg-white border border-gray-200 rounded-xl p-3 flex flex-col lg:flex-row lg:items-center gap-2">
          <div className="relative flex-1 min-w-0">
            <Search size={16} className="absolute left-3 top-1/2 -translate-y-1/2 text-gray-400 pointer-events-none" />
            <input
              type="search"
              value={search}
              onChange={(e) => {
                setSearch(e.target.value);
                resetView();
              }}
              placeholder="Search caption, project, type or date (e.g. Dec 2026)"
              aria-label="Search gallery"
              className="w-full pl-9 pr-8 py-2 border border-gray-300 rounded-lg text-sm focus:ring-2 focus:ring-emerald-500 focus:outline-none"
            />
            {search && (
              <button
                onClick={() => {
                  setSearch("");
                  resetView();
                }}
                className="absolute right-2 top-1/2 -translate-y-1/2 p-1 text-gray-400 hover:text-gray-700"
                aria-label="Clear search"
              >
                <X size={14} />
              </button>
            )}
          </div>
          <div className="grid grid-cols-2 sm:flex sm:flex-wrap items-center gap-2">
            <select
              value={projectFilter}
              onChange={(e) => {
                setProjectFilter(e.target.value);
                resetView();
              }}
              aria-label="Filter by project"
              className={`${selectClass} col-span-2 sm:col-span-1 sm:max-w-[16rem]`}
            >
              <option value={ALL_PROJECTS}>All projects ({items.length})</option>
              <option value="">General only — no project</option>
              <option value={HIDDEN_FROM_MAIN}>Hidden from main gallery</option>
              {GALLERY_PROJECT_OPTIONS.map((option) => (
                <option key={option.slug} value={option.slug}>
                  {option.title}
                </option>
              ))}
            </select>
            <select
              value={typeFilter}
              onChange={(e) => {
                setTypeFilter(e.target.value as TypeFilter);
                resetView();
              }}
              aria-label="Filter by type"
              className={selectClass}
            >
              <option value="all">All types</option>
              <option value="image">Photos ({typeCounts.image})</option>
              <option value="video">Videos ({typeCounts.video})</option>
              <option value="youtube">YouTube links ({typeCounts.youtube})</option>
            </select>
            <select
              value={sortOrder}
              onChange={(e) => {
                setSortOrder(e.target.value as SortOrder);
                setRenderLimit(RENDER_BATCH);
              }}
              aria-label="Sort order"
              className={selectClass}
            >
              <option value="newest">Newest first</option>
              <option value="oldest">Oldest first</option>
            </select>
            <div className="col-span-2 sm:col-span-1 flex rounded-lg border border-gray-300 overflow-hidden w-fit">
              {(
                [
                  ["small", Grid3x3, "Small thumbnails"],
                  ["large", LayoutGrid, "Large thumbnails"],
                ] as const
              ).map(([size, Icon, label]) => (
                <button
                  key={size}
                  onClick={() => changeThumbSize(size)}
                  aria-pressed={thumbSize === size}
                  aria-label={label}
                  title={label}
                  className={`p-2 ${thumbSize === size ? "bg-emerald-700 text-white" : "bg-white text-gray-600 hover:bg-gray-100"}`}
                >
                  <Icon size={16} />
                </button>
              ))}
            </div>
          </div>
        </div>

        {/* Result count + select / bulk actions */}
        <div className="mb-4 flex flex-col sm:flex-row sm:items-center gap-2 min-h-[2.5rem]">
          <p className="text-sm text-gray-600">
            {filtersActive ? (
              <>
                <span className="font-semibold text-gray-900">{visibleItems.length}</span> of {items.length} items match
                <button onClick={clearFilters} className="ml-2 text-emerald-700 font-medium hover:underline">
                  Clear filters
                </button>
              </>
            ) : (
              <>
                <span className="font-semibold text-gray-900">{items.length}</span> items
              </>
            )}
          </p>
          {items.length > 0 &&
            (selectMode ? (
              <div className="flex flex-wrap items-center gap-2 sm:ml-auto">
                <span className="text-sm text-gray-700 font-medium">{selectedIds.size} selected</span>
                <span className="hidden md:inline text-xs text-gray-400">Shift-click to select a range</span>
                <button
                  onClick={toggleSelectAllVisible}
                  disabled={visibleItems.length === 0}
                  className="px-3 py-2 text-sm rounded-lg border border-gray-300 bg-white text-gray-700 hover:bg-gray-100 disabled:opacity-50"
                >
                  {allVisibleSelected ? "Deselect all" : `Select all ${visibleItems.length}`}
                </button>
                <button
                  // YouTube links aren't files we host, so they're skipped.
                  onClick={() =>
                    downloadItems(items.filter((item) => selectedIds.has(item.id) && item.type !== "youtube"))
                  }
                  disabled={selectedIds.size === 0}
                  className="flex items-center gap-1.5 px-3 py-2 text-sm rounded-lg bg-emerald-700 text-white hover:bg-emerald-800 disabled:opacity-50"
                >
                  <Download size={14} />
                  Download
                </button>
                <button
                  onClick={() => setDeleteTargets(items.filter((item) => selectedIds.has(item.id)))}
                  disabled={selectedIds.size === 0}
                  className="flex items-center gap-1.5 px-3 py-2 text-sm rounded-lg bg-red-600 text-white hover:bg-red-700 disabled:opacity-50"
                >
                  <Trash2 size={14} />
                  Delete selected
                </button>
                <button
                  onClick={exitSelectMode}
                  className="px-3 py-2 text-sm rounded-lg bg-gray-200 text-gray-700 hover:bg-gray-300"
                >
                  Cancel
                </button>
              </div>
            ) : (
              <button
                onClick={() => setSelectMode(true)}
                className="flex items-center gap-1.5 px-3 py-2 text-sm rounded-lg border border-gray-300 bg-white text-gray-700 hover:bg-gray-100 w-fit sm:ml-auto"
              >
                <CheckSquare size={14} />
                Select
              </button>
            ))}
        </div>

        {items.length === 0 ? (
          <div className="bg-white rounded-lg shadow-sm p-8 text-center text-gray-500">
            No gallery items yet. Click &quot;Add Media&quot; to upload the first photo or video.
          </div>
        ) : visibleItems.length === 0 ? (
          <div className="bg-white rounded-lg shadow-sm p-8 text-center text-gray-500">
            No media matches these filters.
            <button onClick={clearFilters} className="ml-2 text-emerald-700 font-medium hover:underline">
              Clear filters
            </button>
          </div>
        ) : (
          <div className="space-y-6">
            {monthGroups.map((group) => {
              const monthItems = visibleItems.filter((item) => getGalleryMonthKey(item.createdAt) === group.key);
              const monthAllSelected = selectMode && monthItems.every((item) => selectedIds.has(item.id));
              return (
                <section key={group.key}>
                  <div className="mb-2 flex items-center gap-3">
                    <h2 className="text-sm font-semibold text-gray-800">{group.label}</h2>
                    <span className="text-xs text-gray-500">{monthCounts.get(group.key)} items</span>
                    <span className="flex-1 h-px bg-gray-200" />
                    {selectMode && (
                      <button
                        onClick={() => setGroupSelected(monthItems, !monthAllSelected)}
                        className="text-xs font-medium text-emerald-700 hover:underline"
                      >
                        {monthAllSelected ? "Deselect month" : "Select month"}
                      </button>
                    )}
                  </div>
                  <div className={`grid ${GRID_CLASSES[thumbSize]}`}>
                    {group.items.map((item) => {
                      const isSelected = selectedIds.has(item.id);
                      const titles = getGalleryItemProjectSlugs(item).map((slug) => getGalleryProjectTitle(slug) ?? slug);
                      const duration = item.type === "video" ? formatDuration(item.duration) : null;
                      return (
                        <div
                          key={item.id}
                          role="button"
                          tabIndex={0}
                          aria-label={`${selectMode ? "Select" : "Preview"} ${GALLERY_TYPE_LABELS[item.type].toLowerCase()}${
                            item.caption ? `: ${item.caption}` : ""
                          }`}
                          onClick={(e) => handleCardActivate(item, e)}
                          onKeyDown={(e) => {
                            if (e.key === "Enter" || e.key === " ") {
                              e.preventDefault();
                              handleCardActivate(item, e);
                            }
                          }}
                          className={`relative aspect-square rounded-md overflow-hidden bg-gray-100 border group cursor-pointer focus:outline-none focus-visible:ring-2 focus-visible:ring-emerald-500 ${
                            isSelected ? "border-red-500 ring-2 ring-red-500" : "border-gray-200 hover:border-emerald-400"
                          }`}
                        >
                          <GalleryThumb item={item} size={thumbPixels} />
                          {(item.type === "youtube" || item.type === "video") && (
                            <span className="pointer-events-none absolute inset-0 flex items-center justify-center" aria-hidden="true">
                              <span
                                className={`flex items-center justify-center w-7 h-5 rounded-md text-white shadow ${
                                  item.type === "youtube" ? "bg-red-600" : "bg-black/70"
                                }`}
                              >
                                <Play size={11} className="ml-0.5 fill-current" />
                              </span>
                            </span>
                          )}
                          {selectMode ? (
                            <>
                              {isSelected && <div className="absolute inset-0 bg-red-500/20 pointer-events-none" />}
                              <span
                                aria-hidden="true"
                                className={`absolute top-1 right-1 w-5 h-5 rounded border-2 flex items-center justify-center ${
                                  isSelected ? "bg-red-600 border-red-600 text-white" : "bg-white/90 border-gray-400"
                                }`}
                              >
                                {isSelected && <Check size={12} strokeWidth={3} />}
                              </span>
                            </>
                          ) : (
                            <>
                              <button
                                onClick={(e) => {
                                  e.stopPropagation();
                                  setDeleteTargets([item]);
                                }}
                                className="absolute top-1 right-1 bg-white/90 text-red-600 p-1 rounded-full opacity-0 group-hover:opacity-100 focus:opacity-100 transition-opacity hover:bg-white"
                                aria-label="Delete item"
                                title="Delete item"
                              >
                                <Trash2 size={12} />
                              </button>
                              <button
                                onClick={(e) => {
                                  e.stopPropagation();
                                  openAssign(item);
                                }}
                                className="absolute top-1 left-1 bg-white/90 text-emerald-600 p-1 rounded-full opacity-0 group-hover:opacity-100 focus:opacity-100 transition-opacity hover:bg-white"
                                aria-label="Change where to show"
                                title="Change where to show"
                              >
                                <Tag size={12} />
                              </button>
                            </>
                          )}
                          {titles.length > 0 && (
                            <span
                              className="pointer-events-none absolute top-1 left-7 right-7 bg-emerald-600/85 text-white text-[9px] xs:text-[10px] px-1.5 py-0.5 rounded truncate"
                              title={titles.join(", ")}
                            >
                              {titles.length > 1 ? `${titles[0]} +${titles.length - 1}` : titles[0]}
                            </span>
                          )}
                          {duration && (
                            <span
                              className={`pointer-events-none absolute left-1 bg-black/70 text-white text-[9px] xs:text-[10px] px-1 rounded ${
                                item.caption ? "bottom-6" : "bottom-1"
                              }`}
                            >
                              {duration}
                            </span>
                          )}
                          {item.hideFromMainGallery && (
                            <span
                              className={`absolute right-1 bg-gray-900/75 text-white p-1 rounded-full ${item.caption ? "bottom-6" : "bottom-1"}`}
                              title="Hidden from the main gallery slider"
                            >
                              <EyeOff size={10} />
                            </span>
                          )}
                          {item.caption && (
                            <span className="pointer-events-none absolute bottom-0 inset-x-0 bg-black/50 text-white text-[9px] xs:text-[10px] px-1.5 py-0.5 truncate">
                              {item.caption}
                            </span>
                          )}
                        </div>
                      );
                    })}
                  </div>
                </section>
              );
            })}

            {visibleItems.length > renderedItems.length && (
              <div className="text-center">
                <button
                  onClick={() => setRenderLimit((n) => n + RENDER_BATCH)}
                  className="px-5 py-2.5 rounded-full border border-emerald-300 bg-white text-sm font-semibold text-emerald-800 hover:bg-emerald-50"
                >
                  Show more ({visibleItems.length - renderedItems.length} left)
                </button>
              </div>
            )}
          </div>
        )}
      </div>

      {/* Rendered before the dialogs below so they stack on top of it. */}
      {previewIndex !== -1 && (
        <GalleryPreviewModal
          items={visibleItems}
          index={previewIndex}
          onIndexChange={(index) => setPreviewId(visibleItems[index]?.id ?? null)}
          onClose={() => setPreviewId(null)}
          onDelete={(item) => setDeleteTargets([item])}
          onEditPlacement={openAssign}
          paused={deleteTargets.length > 0 || assignTarget !== null}
        />
      )}

      <AddGalleryItemModal
        show={showAddModal}
        user={user}
        defaultProjectSlugs={uploadDefaultSlugs}
        onUploaded={handleUploaded}
        onCancel={() => setShowAddModal(false)}
      />

      {assignTarget && (
        <div className="fixed inset-0 bg-black bg-opacity-50 flex items-center justify-center p-4 z-50">
          <div className="bg-white rounded-lg p-6 w-full max-w-sm">
            <h3 className="text-lg font-semibold mb-4">Where to Show</h3>
            <GalleryProjectChecklist
              inMainGallery={assignInMain}
              onMainGalleryChange={setAssignInMain}
              selected={assignSlugs}
              onChange={setAssignSlugs}
              disabled={isAssigning}
            />
            <div className="flex gap-3 mt-4">
              <button
                onClick={handleAssignConfirm}
                disabled={isAssigning}
                className="flex-1 bg-emerald-600 text-white p-3 rounded-lg hover:bg-emerald-700 transition-colors disabled:opacity-60"
              >
                {isAssigning ? "Saving…" : "Save"}
              </button>
              <button
                onClick={() => setAssignTarget(null)}
                disabled={isAssigning}
                className="flex-1 bg-gray-300 text-gray-700 p-3 rounded-lg hover:bg-gray-400 transition-colors disabled:opacity-60"
              >
                Cancel
              </button>
            </div>
          </div>
        </div>
      )}

      <DeleteConfirmationModal
        show={deleteTargets.length > 0}
        onCancel={() => {
          if (!isDeleting) setDeleteTargets([]);
        }}
        onConfirm={handleDeleteConfirm}
        description={
          isDeleting
            ? deleteTargets.length > 1
              ? `Deleting ${Math.min(deleteProgress + 1, deleteTargets.length)} of ${deleteTargets.length}...`
              : "Deleting..."
            : deleteTargets.length > 1
              ? `Are you sure you want to delete these ${deleteTargets.length} items? This action cannot be undone.`
              : deleteTargets[0]?.type === "youtube"
                ? "Remove this YouTube video from the gallery? The video itself stays on YouTube."
                : `Are you sure you want to delete this ${deleteTargets[0]?.type ?? "item"}? This action cannot be undone.`
        }
      />
    </>
  );
};

export default GalleryScreen;
