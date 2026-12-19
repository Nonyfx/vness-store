import { handleUpload } from "@vercel/blob/client";
import { NextResponse } from "next/server";
import { isAdmin } from "../../../../../lib/auth";

export const dynamic = "force-dynamic";

const ALLOWED_TYPES = ["video/mp4", "video/webm", "video/quicktime"];
const MAX_BYTES = 100 * 1024 * 1024;

export async function POST(req) {
  let body;
  try { body = await req.json(); } catch { return NextResponse.json({ error: "Invalid upload request." }, { status: 400 }); }
  try {
    const result = await handleUpload({
      request: req,
      body,
      onBeforeGenerateToken: async (pathname) => {
        if (!(await isAdmin())) throw new Error("Login required");
        if (!/^products\/[a-zA-Z0-9._-]{1,80}$/.test(pathname)) throw new Error("Invalid upload path");
        return {
          allowedContentTypes: ALLOWED_TYPES,
          maximumSizeInBytes: MAX_BYTES,
          addRandomSuffix: true,
          allowOverwrite: false,
        };
      },
    });
    return NextResponse.json(result);
  } catch (error) {
    const loginRequired = error?.message === "Login required";
    console.error("[v0] Video upload token failed", error);
    return NextResponse.json({ error: loginRequired ? "Login required" : "Video upload could not start. Try again." }, { status: loginRequired ? 401 : 400 });
  }
}
