import { NextResponse } from "next/server";
import { put } from "@vercel/blob";
import { isAdmin } from "../../../../lib/auth";
export const dynamic = "force-dynamic";

export async function POST(req) {
  if (!(await isAdmin())) return NextResponse.json({ error: "Login required" }, { status: 401 });
  try {
    const name = (new URL(req.url).searchParams.get("filename") || "photo.jpg").replace(/[^\w.-]/g, "_");
    const blob = await put("products/" + name, await req.arrayBuffer(), { access: "public", contentType: "image/jpeg" });
    return NextResponse.json({ url: blob.url });
  } catch (e) {
    return NextResponse.json({ error: "Upload failed. Is Blob storage connected?" }, { status: 500 });
  }
}
