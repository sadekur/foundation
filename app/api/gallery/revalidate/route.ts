import { revalidatePath } from "next/cache";
import { NextResponse } from "next/server";
import { verifyAdminRequest } from "@/lib/firebaseAdmin";

// POST /api/gallery/revalidate — admin-only. The public pages that show gallery media (home
// slider, /projects, every /projects/[slug]) are ISR pages with a 5-minute window, because the
// Firestore SDK isn't fetch and can't be tagged. GalleryScreen calls this after every upload,
// re-tag and delete so the change shows up on the next visit instead of up to 5 minutes later.
export async function POST(request: Request) {
  const uid = await verifyAdminRequest(request);
  if (!uid) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  revalidatePath("/");
  revalidatePath("/projects");
  revalidatePath("/projects/[slug]", "page");
  return NextResponse.json({ revalidated: true });
}
