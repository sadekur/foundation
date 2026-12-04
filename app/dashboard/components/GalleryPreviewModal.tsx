"use client";

import { useEffect } from "react";
import {
  ChevronLeft,
  ChevronRight,
  Download,
  ExternalLink,
  Eye,
  EyeOff,
  Image as ImageIcon,
  Tag,
  Trash2,
  Video,
  X,
  Youtube,
} from "lucide-react";
import { getGalleryItemProjectSlugs } from "@/lib/gallery";
import type { GalleryItem } from "@/types";
import { getGalleryProjectTitle } from "./galleryProjectOptions";
import {
  GALLERY_TYPE_LABELS,
  formatBytes,
  formatDuration,
  formatGalleryDateTime,
  getGalleryDownloadUrl,
  getGalleryFileName,
  getGalleryPreviewImageUrl,
} from "./galleryMedia";

interface GalleryPreviewModalProps {
  // The grid's current filtered + sorted list, so prev/next step through what the admin sees.
  items: GalleryItem[];
  index: number;
  onIndexChange: (index: number) => void;
  onClose: () => void;
  onDelete: (item: GalleryItem) => void;
  onEditPlacement: (item: GalleryItem) => void;
  // True while a dialog opened from here (delete confirm, "where to show") is on top, so the
  // arrow keys and Escape go to that dialog instead of this one.
  paused: boolean;
}

const TYPE_ICONS = { image: ImageIcon, video: Video, youtube: Youtube };

const DetailRow = ({ label, children }: { label: string; children: React.ReactNode }) => (
  <div>
    <dt className="text-[11px] font-semibold uppercase tracking-wide text-gray-500">{label}</dt>
    <dd className="mt-0.5 text-sm text-gray-900 break-words">{children}</dd>
  </div>
);

const GalleryPreviewModal = ({
  items,
  index,
  onIndexChange,
  onClose,
  onDelete,
  onEditPlacement,
  paused,
}: GalleryPreviewModalProps) => {
  const item = items[index];
  const hasPrev = index > 0;
  const hasNext = index < items.length - 1;

  useEffect(() => {
    if (paused) return;
    const handleKey = (event: KeyboardEvent) => {
      const target = event.target as HTMLElement | null;
      if (target && ["INPUT", "TEXTAREA", "SELECT"].includes(target.tagName)) return;
      if (event.key === "Escape") onClose();
      else if (event.key === "ArrowLeft" && hasPrev) onIndexChange(index - 1);
      else if (event.key === "ArrowRight" && hasNext) onIndexChange(index + 1);
    };
    window.addEventListener("keydown", handleKey);
    return () => window.removeEventListener("keydown", handleKey);
  }, [paused, index, hasPrev, hasNext, onClose, onIndexChange]);

  // Stop the page behind from scrolling while the popup is open.
  useEffect(() => {
    const previous = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    return () => {
      document.body.style.overflow = previous;
    };
  }, []);

  if (!item) return null;

  const TypeIcon = TYPE_ICONS[item.type];
  const projectTitles = getGalleryItemProjectSlugs(item).map((slug) => getGalleryProjectTitle(slug) ?? slug);
  const fileName = getGalleryFileName(item);
  const size = formatBytes(item.bytes);
  const duration = formatDuration(item.duration);
  const dimensions = item.width && item.height ? `${item.width} × ${item.height}` : null;
  const fileDetails = [item.format?.toUpperCase(), dimensions, duration, size].filter(Boolean).join(" · ");

  const navButtonClass =
    "absolute top-1/2 -translate-y-1/2 p-2 rounded-full bg-black/50 text-white hover:bg-black/70 transition-colors disabled:opacity-0 disabled:pointer-events-none";

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-0 sm:p-4" role="dialog" aria-modal="true">
      <div className="absolute inset-0 bg-black/80" onClick={onClose} />

      <div className="relative flex flex-col lg:flex-row w-full max-w-6xl h-full sm:h-[90vh] bg-white sm:rounded-xl overflow-hidden shadow-2xl">
        {/* Media */}
        <div className="relative flex-1 min-h-0 bg-gray-950 flex items-center justify-center">
          {item.type === "youtube" && item.youtubeId ? (
            <iframe
              key={item.id}
              src={`https://www.youtube-nocookie.com/embed/${item.youtubeId}?rel=0&modestbranding=1`}
              title={item.caption || "YouTube video"}
              allow="accelerometer; encrypted-media; gyroscope; picture-in-picture; fullscreen"
              allowFullScreen
              className="w-full aspect-video max-h-full"
            />
          ) : item.type === "video" ? (
            <video key={item.id} src={item.url} controls preload="metadata" className="max-w-full max-h-full" />
          ) : (
            // eslint-disable-next-line @next/next/no-img-element -- admin-only preview, not worth next/image here
            <img
              key={item.id}
              src={getGalleryPreviewImageUrl(item)}
              onError={(e) => {
                if (e.currentTarget.src !== item.url) e.currentTarget.src = item.url;
              }}
              alt={item.caption ?? ""}
              className="max-w-full max-h-full object-contain"
            />
          )}

          <button
            onClick={() => onIndexChange(index - 1)}
            disabled={!hasPrev}
            className={`${navButtonClass} left-2`}
            aria-label="Previous item"
            title="Previous (←)"
          >
            <ChevronLeft size={22} />
          </button>
          <button
            onClick={() => onIndexChange(index + 1)}
            disabled={!hasNext}
            className={`${navButtonClass} right-2`}
            aria-label="Next item"
            title="Next (→)"
          >
            <ChevronRight size={22} />
          </button>
          <span className="absolute top-3 left-3 rounded-full bg-black/60 px-2.5 py-1 text-xs text-white">
            {index + 1} / {items.length}
          </span>
        </div>

        {/* Details + actions */}
        <aside className="relative w-full lg:w-80 shrink-0 max-h-[45%] lg:max-h-none overflow-y-auto border-t lg:border-t-0 lg:border-l border-gray-200 p-4 sm:p-5">
          <button
            onClick={onClose}
            className="absolute top-3 right-3 p-1.5 rounded-full text-gray-500 hover:bg-gray-100 hover:text-gray-800"
            aria-label="Close preview"
            title="Close (Esc)"
          >
            <X size={20} />
          </button>

          <div className="flex items-center gap-2 pr-8 text-sm font-semibold text-emerald-800">
            <TypeIcon size={16} />
            {GALLERY_TYPE_LABELS[item.type]}
          </div>
          <p className={`mt-2 text-base ${item.caption ? "text-gray-900" : "text-gray-400 italic"}`}>
            {item.caption || "No caption"}
          </p>

          <dl className="mt-4 space-y-3">
            <DetailRow label="Uploaded">{formatGalleryDateTime(item.createdAt)}</DetailRow>
            <DetailRow label="Projects">
              {projectTitles.length > 0 ? (
                <span className="flex flex-wrap gap-1">
                  {projectTitles.map((title) => (
                    <span key={title} className="rounded bg-emerald-50 border border-emerald-200 px-1.5 py-0.5 text-xs text-emerald-800">
                      {title}
                    </span>
                  ))}
                </span>
              ) : (
                <span className="text-gray-500">None (general)</span>
              )}
            </DetailRow>
            <DetailRow label="Main gallery slider">
              {item.hideFromMainGallery ? (
                <span className="inline-flex items-center gap-1.5 text-gray-600">
                  <EyeOff size={14} /> Hidden
                </span>
              ) : (
                <span className="inline-flex items-center gap-1.5 text-emerald-700">
                  <Eye size={14} /> Shown
                </span>
              )}
            </DetailRow>
            {fileDetails && <DetailRow label="File">{fileDetails}</DetailRow>}
            {fileName && <DetailRow label="File name">{fileName}</DetailRow>}
          </dl>

          <div className="mt-5 grid gap-2">
            <button
              onClick={() => onEditPlacement(item)}
              className="flex items-center justify-center gap-2 rounded-lg border border-emerald-300 bg-emerald-50 px-3 py-2.5 text-sm font-medium text-emerald-800 hover:bg-emerald-100"
            >
              <Tag size={15} />
              Change where to show
            </button>
            {item.type === "youtube" ? (
              <a
                href={item.url}
                target="_blank"
                rel="noopener noreferrer"
                className="flex items-center justify-center gap-2 rounded-lg border border-gray-300 px-3 py-2.5 text-sm font-medium text-gray-700 hover:bg-gray-50"
              >
                <ExternalLink size={15} />
                Open on YouTube
              </a>
            ) : (
              <div className="grid grid-cols-2 gap-2">
                <a
                  href={getGalleryDownloadUrl(item.url)}
                  rel="noopener"
                  className="flex items-center justify-center gap-2 rounded-lg border border-gray-300 px-3 py-2.5 text-sm font-medium text-gray-700 hover:bg-gray-50"
                >
                  <Download size={15} />
                  Download
                </a>
                <a
                  href={item.url}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="flex items-center justify-center gap-2 rounded-lg border border-gray-300 px-3 py-2.5 text-sm font-medium text-gray-700 hover:bg-gray-50"
                >
                  <ExternalLink size={15} />
                  Original
                </a>
              </div>
            )}
            <button
              onClick={() => onDelete(item)}
              className="flex items-center justify-center gap-2 rounded-lg bg-red-600 px-3 py-2.5 text-sm font-medium text-white hover:bg-red-700"
            >
              <Trash2 size={15} />
              {item.type === "youtube" ? "Remove from gallery" : "Delete"}
            </button>
          </div>
          <p className="mt-4 text-xs text-gray-400">Tip: use ← → to move between items, Esc to close.</p>
        </aside>
      </div>
    </div>
  );
};

export default GalleryPreviewModal;
