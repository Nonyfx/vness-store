import { NextResponse } from "next/server";
import { get as getVercelBlob } from "@vercel/blob";
import { eq } from "drizzle-orm";
import { isAdmin } from "../../../../lib/auth";
import { createR2Upload } from "../../../../lib/r2";
import { db } from "../../../../lib/db/index";
import { storeConfig } from "../../../../lib/db/schema";
import { normalizeMedia, withMedia } from "../../../../lib/media";
import { PRODUCT_CATALOG_VERSION } from "../../../../lib/store";

export const dynamic = "force-dynamic";
export const runtime = "nodejs";
export const maxDuration = 60;

const OLD_BLOB_HOST = ".public.blob.vercel-storage.com";

function migrationFailure(stage, message, status, details = {}) {
  console.error("[vness] media migration failure", { stage, message, ...details });
  return NextResponse.json({ error: message, stage, ...details }, { status });
}

export async function POST() {
  try {
    if (!(await isAdmin())) return migrationFailure("auth", "Your admin session has expired. Sign in again, then retry the restoration.", 401);
    if (!db) return migrationFailure("database", "The store database is not configured on this deployment.", 503);

    // Read the saved store row directly. Do not call getData(): it fetches the CMS
    // catalog first, which is unrelated to this repair and can block migration.
    const [saved] = await db.select().from(storeConfig).where(eq(storeConfig.id, "main")).limit(1);
    if (!saved || !Array.isArray(saved.products)) {
      return migrationFailure("catalogue", "The saved product catalogue could not be found. No products were changed.", 404);
    }

    const products = saved.products.map(withMedia);
    let target = null;
    for (let productIndex = 0; productIndex < products.length && !target; productIndex += 1) {
      const media = normalizeMedia(products[productIndex]);
      for (let mediaIndex = 0; mediaIndex < media.length; mediaIndex += 1) {
        const item = media[mediaIndex];
        if (typeof item.url === "string" && item.url.includes(OLD_BLOB_HOST)) {
          target = { productIndex, productName: products[productIndex].name || "Unnamed product", item };
          break;
        }
      }
    }

    if (!target) {
      return NextResponse.json({ done: true, remaining: 0, message: "No old Vercel Blob media remains." });
    }

    // First use Vercel's Blob SDK. It authenticates reads with the project's
    // Blob credentials/OIDC where available; a raw anonymous fetch can return
    // 403 even while the object is still present in the original store.
    let bytes = null;
    let contentType = "";
    let sdkReadError = null;
    try {
      const original = await getVercelBlob(target.item.url, { access: "public", useCache: false });
      if (original?.statusCode === 200 && original.stream) {
        bytes = await new Response(original.stream).arrayBuffer();
        contentType = original.blob?.contentType || "";
      }
    } catch (error) {
      // Keep a safe diagnostic only; never expose storage credentials.
      sdkReadError = error?.name || "Blob SDK read failed";
    }

    // Retain the public URL fallback for files that remain anonymously readable.
    if (!bytes) {
      let source;
      try {
        source = await fetch(target.item.url, { cache: "no-store", redirect: "follow", signal: AbortSignal.timeout(25000) });
      } catch (error) {
        return migrationFailure("download", "Could not read the original Vercel Blob file using the authenticated SDK or its public URL. No product record was changed.", 502, { product: target.productName, sdkReadError });
      }
      if (!source.ok) {
        const detail = source.status === 402 || source.status === 429
          ? "Vercel Blob is refusing downloads (HTTP " + source.status + "). Its transfer allowance may be exhausted; the original file must be downloadable before it can be copied."
          : "The original Vercel Blob file returned HTTP " + source.status + " after the authenticated SDK read also failed. The product record is unchanged.";
        return migrationFailure("download", detail, 502, { sourceStatus: source.status, product: target.productName, sdkReadError });
      }
      bytes = await source.arrayBuffer();
      contentType = source.headers.get("content-type") || "";
    }

    contentType = (contentType || (target.item.type === "video" ? "video/mp4" : "image/jpeg")).split(";")[0].trim().toLowerCase();
    if (!contentType.startsWith("image/") && !contentType.startsWith("video/")) {
      return migrationFailure("download", "The original URL did not return an image or video file. No product data was changed.", 502, { product: target.productName });
    }
    if (!bytes.byteLength) return migrationFailure("download", "The original media file is empty. No product data was changed.", 502, { product: target.productName });

    let upload;
    try {
      const filename = decodeURIComponent(new URL(target.item.url).pathname.split("/").pop() || "media");
      upload = createR2Upload({ filename, contentType });
    } catch (error) {
      return migrationFailure("r2-sign", error?.message || "Cloudflare R2 is not configured.", 503, { product: target.productName });
    }

    let destination;
    try {
      destination = await fetch(upload.uploadUrl, {
        method: "PUT",
        headers: { "Content-Type": contentType },
        body: bytes,
        signal: AbortSignal.timeout(25000),
      });
    } catch (error) {
      return migrationFailure("r2-upload", "Could not connect to Cloudflare R2. The old product URL is still saved. " + (error?.message || ""), 502, { product: target.productName });
    }
    if (!destination.ok) {
      const detail = await destination.text().catch(() => "");
      return migrationFailure("r2-upload", "Cloudflare R2 rejected the file (HTTP " + destination.status + "). " + detail.slice(0, 300), 502, { product: target.productName, destinationStatus: destination.status });
    }

    const oldUrl = target.item.url;
    const nextProducts = products.map((product) => {
      const media = normalizeMedia(product).map((item) => item.url === oldUrl ? { ...item, url: upload.url } : item);
      return {
        ...product,
        media,
        images: media.filter((item) => item.type === "image").map((item) => item.url),
        videos: media.filter((item) => item.type === "video").map((item) => item.url),
      };
    });

    // Only update the DB after the R2 upload succeeds.
    await db.update(storeConfig).set({
      products: nextProducts,
      updatedAt: new Date(),
      catalogVersion: saved.catalogVersion || PRODUCT_CATALOG_VERSION,
    }).where(eq(storeConfig.id, "main"));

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
    return migrationFailure("server", error?.message || "Could not restore the old product media.", 500);
  }
}
