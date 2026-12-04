import type { Metadata } from "next";
import { getBlogPosts } from "@/lib/blogger";
import { getGalleryItems } from "@/lib/gallery";
import { HomeContent } from "./components/HomeContent";

export const metadata: Metadata = {
  // `absolute` skips the root "%s | As-Salsabil Foundation" template: a "Home | …" prefix
  // adds nothing in search results or link previews, so the home page shows the bilingual name.
  title: { absolute: "আস্-সালসাবিল ফাউন্ডেশন | As-Salsabil Foundation" },
  description:
    "As-Salsabil Foundation runs Zakat, sadaqah jariyah, and rehabilitation projects in Gobindaganj, Gaibandha, following the Sunnah of the Prophet (peace be upon him).",
};

const LATEST_POST_COUNT = 3;

// The gallery slider is read via the Firestore SDK (not fetch), so without this it would be
// frozen at build time. The admin Gallery also revalidates this page on every change.
export const revalidate = 300;

export default async function HomePage() {
  const [{ posts }, { items: galleryItems }] = await Promise.all([
    getBlogPosts({ maxResults: LATEST_POST_COUNT }),
    getGalleryItems(),
  ]);
  return <HomeContent latestPosts={posts} galleryItems={galleryItems} />;
}
