import { NextResponse } from "next/server";
import { isAdmin } from "../../../../lib/auth";
import { createR2Upload } from "../../../../lib/r2";
export const dynamic = "force-dynamic";

export async function POST(req) {
  if (!(await isAdmin())) return NextResponse.json({ error: "Login required" }, { status: 401 });
  try {
    const body = await req.json();
    const contentType = String(body.contentType || "").toLowerCase();
    const size = Number(body.size || 0);
    if (!["image/jpeg", "image/png", "image/webp"].includes(contentType)) return NextResponse.json({ error: "Choose a JPEG, PNG, or WebP image." }, { status: 415 });
    if (!Number.isFinite(size) || size <= 0 || size > 4 * 1024 * 1024) return NextResponse.json({ error: "Image is empty or larger than 4 MB." }, { status: 413 });
    return NextResponse.json(createR2Upload({ filename: body.filename || "photo.jpg", contentType }));
  } catch (error) {
    console.error("[vness] R2 image upload URL failed", error);
    return NextResponse.json({ error: error.message || "Image upload could not start." }, { status: 500 });
  }
}
