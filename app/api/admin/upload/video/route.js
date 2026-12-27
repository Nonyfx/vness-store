import { NextResponse } from "next/server";
import { isAdmin } from "../../../../../lib/auth";
import { createR2Upload } from "../../../../../lib/r2";
export const dynamic = "force-dynamic";
const ALLOWED_TYPES = ["video/mp4", "video/webm", "video/quicktime"];
const MAX_BYTES = 100 * 1024 * 1024;
export async function POST(req) {
  if (!(await isAdmin())) return NextResponse.json({ error: "Login required" }, { status: 401 });
  try {
    const body = await req.json();
    const contentType = String(body.contentType || "").toLowerCase();
    const size = Number(body.size || 0);
    if (!ALLOWED_TYPES.includes(contentType)) return NextResponse.json({ error: "Choose an MP4, WebM or MOV video." }, { status: 415 });
    if (!Number.isFinite(size) || size <= 0 || size > MAX_BYTES) return NextResponse.json({ error: "Video is too large. Keep it under 100 MB." }, { status: 413 });
    return NextResponse.json(createR2Upload({ filename: body.filename || "video.mp4", contentType }));
  } catch (error) {
    console.error("[vness] R2 video upload URL failed", error);
    return NextResponse.json({ error: error.message || "Video upload could not start." }, { status: 500 });
  }
}
