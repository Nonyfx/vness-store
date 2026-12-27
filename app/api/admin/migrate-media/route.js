import { NextResponse } from "next/server";
import { isAdmin } from "../../../../lib/auth";
import { createR2Upload } from "../../../../lib/r2";
import { getData, PRODUCT_CATALOG_VERSION, saveData } from "../../../../lib/store";
import { normalizeMedia } from "../../../../lib/media";

export const dynamic = "force-dynamic";
export const runtime = "nodejs";
export const maxDuration = 60;

const OLD_BLOB_HOST = ".public.blob.vercel-storage.com";

export async function POST() {
  if (!(await isAdmin())) return NextResponse.json({ error: "Login required" }, { status: 401 });

  try {
    const data = await getData();
    const products = Array.isArray(data.products) ? data.products : [];
    let target = null;

    for (let productIndex = 0; productIndex < products.length && !target; productIndex += 1) {
      const media = normalizeMedia(products[productIndex]);
      for (let mediaIndex = 0; mediaIndex < media.length; mediaIndex += 1) {
        const item = media[mediaIndex];
        if (typeof item.url === "string" && item.url.includes(OLD_BLOB_HOST)) {
          target = { productIndex, mediaIndex, productName: products[productIndex].name, item };
          break;
        }
      }
    }

    if (!target) {
      return NextResponse.json({ done: true, message: "All existing product media has been moved to Cloudflare R2." });
    }

    const source = await fetch(target.item.url, { cache: "no-store", redirect: "follow" });
    if (!source.ok) {
      const detail = source.status === 402 || source.status === 429
        ? "Vercel Blob is refusing downloads because its transfer allowance is exhausted. The original files must become downloadable before they can be copied."
        : `The old Vercel Blob file could not be downloaded (HTTP ${source.status}).`;
      return NextResponse.json({ error: detail, sourceStatus: source.status, product: target.productName }, { status: 502 });
    }

    const contentType = (source.headers.get("content-type") || (target.item.type === "video" ? "video/mp4" : "image/jpeg")).split(";")[0].trim().toLowerCase();
    if (!contentType.startsWith("image/") && !contentType.startsWith("video/")) {
      return NextResponse.json({ error: "The old media URL did not return an image or video file.", product: target.productName }, { status: 502 });
    }
    const bytes = await source.arrayBuffer();
    if (!bytes.byteLength) return NextResponse.json({ error: "The old media file is empty.", product: target.productName }, { status: 502 });

    const filename = decodeURIComponent(new URL(target.item.url).pathname.split("/").pop() || "media");
    const upload = createR2Upload({ filename, contentType });
    const destination = await fetch(upload.uploadUrl, {
      method: "PUT",
      headers: { "Content-Type": contentType },
      body: bytes,
    });
    if (!destination.ok) {
      return NextResponse.json({ error: `Cloudflare R2 rejected the copied file (HTTP ${destination.status}). Check the R2 credentials and bucket configuration.`, product: target.productName }, { status: 502 });
    }

    const oldUrl = target.item.url;
    const nextProducts = products.map((product, index) => {
      const media = normalizeMedia(product).map((item) => item.url === oldUrl ? { ...item, url: upload.url } : item);
      return {
        ...product,
        media,
        images: media.filter((item) => item.type === "image").map((item) => item.url),
        videos: media.filter((item) => item.type === "video").map((item) => item.url),
      };
    });

    await saveData({
      products: nextProducts,
      site: data.site,
      catalogVersion: data.catalogVersion || PRODUCT_CATALOG_VERSION,
    });

    const remaining = nextProducts.reduce((count, product) => count + normalizeMedia(product).filter((item) => item.url.includes(OLD_BLOB_HOST)).length, 0);
    return NextResponse.json({
      ok: true,
      migrated: { product: target.productName, type: target.item.type },
      remaining,
      done: remaining === 0,
      message: remaining === 0 ? "All existing product media has been moved." : "One file restored. Continue to move the next file.",
    });
  } catch (error) {
    console.error("[vness] Existing media migration failed", error);
    return NextResponse.json({ error: error?.message || "Could not restore the old product media." }, { status: 500 });
  }
}
