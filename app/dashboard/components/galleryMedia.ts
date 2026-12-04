// Small display helpers for the admin Gallery grid and its preview popup.
import type { GalleryItem, GalleryItemType } from "@/types";
import { getYouTubeThumbnailUrl } from "@/lib/youtubeVideo";

const isCloudinaryUpload = (url: string) => url.includes("res.cloudinary.com") && url.includes("/upload/");

// Cloudinary builds resized copies on the fly from a transformation segment inserted right after
// "/upload/", so the grid loads ~300px thumbnails instead of every full-size original. For a
// video, swapping the extension to .jpg returns a still frame (so_0 = the first one) in place of
// the video file. Callers fall back to item.url if a derived URL ever fails to load.
export const getGalleryThumbnailUrl = (item: GalleryItem, size = 320): string => {
  if (item.type === "youtube") return item.youtubeId ? getYouTubeThumbnailUrl(item.youtubeId) : "";
  if (!isCloudinaryUpload(item.url)) return item.url;
  if (item.type === "video") {
    return item.url
      .replace("/upload/", `/upload/so_0,c_fill,w_${size},h_${size},q_auto/`)
      .replace(/\.[a-z0-9]+$/i, ".jpg");
  }
  return item.url.replace("/upload/", `/upload/c_fill,w_${size},h_${size},q_auto,f_auto/`);
};

// A screen-sized copy for the preview popup: much lighter than a phone camera original, still
// sharp at full width.
export const getGalleryPreviewImageUrl = (item: GalleryItem): string =>
  isCloudinaryUpload(item.url) ? item.url.replace("/upload/", "/upload/c_limit,w_1600,h_1600,q_auto,f_auto/") : item.url;

// The `download` attribute is ignored for cross-origin URLs (browsers just open the file), so
// ask Cloudinary for a Content-Disposition: attachment response via its fl_attachment flag.
export const getGalleryDownloadUrl = (url: string) => url.replace("/upload/", "/upload/fl_attachment/");

export const GALLERY_TYPE_LABELS: Record<GalleryItemType, string> = {
  image: "Photo",
  video: "Video",
  youtube: "YouTube link",
};

export const formatGalleryDate = (iso: string) =>
  new Date(iso).toLocaleDateString("en-GB", { day: "numeric", month: "short", year: "numeric" });

export const formatGalleryDateTime = (iso: string) =>
  new Date(iso).toLocaleString("en-GB", {
    day: "numeric",
    month: "short",
    year: "numeric",
    hour: "numeric",
    minute: "2-digit",
  });

// "2026-12" style key and "December 2026" label, in the admin's local time.
export const getGalleryMonthKey = (iso: string) => {
  const date = new Date(iso);
  return `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, "0")}`;
};

export const formatGalleryMonth = (iso: string) =>
  new Date(iso).toLocaleDateString("en-GB", { month: "long", year: "numeric" });

export const formatBytes = (bytes?: number) => {
  if (!bytes) return null;
  if (bytes < 1024 * 1024) return `${Math.max(1, Math.round(bytes / 1024))} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
};

export const formatDuration = (seconds?: number) => {
  if (!seconds) return null;
  const total = Math.round(seconds);
  return `${Math.floor(total / 60)}:${String(total % 60).padStart(2, "0")}`;
};

// The file name part of a Cloudinary publicId ("gallery/abc123" -> "abc123"), searchable so
// an admin can paste a name they recognise.
export const getGalleryFileName = (item: GalleryItem) => item.publicId?.split("/").pop() ?? null;
