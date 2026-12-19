import { NextResponse } from "next/server";
import { put } from "@vercel/blob";
import { isAdmin } from "../../../../lib/auth";
export const dynamic = "force-dynamic";

export async function POST(req) {
  if (!(await isAdmin())) return NextResponse.json({ error: "Login required" }, { status: 401 });
  const contentType = req.headers.get("content-type")?.split(";")[0].trim().toLowerCase();
  if (!["image/jpeg", "image/png", "image/webp"].includes(contentType)) {
    return NextResponse.json({ error: "Choose a JPEG, PNG, or WebP image." }, { status: 415 });
  }
  const declaredSize = Number(req.headers.get("content-length") || 0);
  if (declaredSize > 4 * 1024 * 1024) {
    return NextResponse.json({ error: "Image is too large. Choose an image under 4 MB." }, { status: 413 });
  }
  try {
    const bytes = await req.arrayBuffer();
    if (!bytes.byteLength || bytes.byteLength > 4 * 1024 * 1024) {
      return NextResponse.json({ error: "Image is empty or larger than 4 MB." }, { status: 413 });
    }
    const requestedName = new URL(req.url).searchParams.get("filename") || "photo.jpg";
    const name = requestedName.replace(/[^a-zA-Z0-9._-]/g, "_").slice(0, 100) || "photo.jpg";
    const blob = await put(`products/${name}`, bytes, {
      access: "public",
      contentType,
      addRandomSuffix: true,
      allowOverwrite: false,
    });
    return NextResponse.json({ url: blob.url });
  } catch (error) {
    console.error("[v0] Product image upload failed", error);
    return NextResponse.json({ error: "Image upload failed. Try again; if it continues, reconnect Vercel Blob for this project." }, { status: 500 });
  }
}
