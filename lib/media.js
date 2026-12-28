const isAllowedUrl = (url) => typeof url === "string" && (url.startsWith("/") || url.startsWith("https://"));

export function normalizeMedia(product) {
  const media = [];
  const seen = new Set();
  const add = (type, url) => {
    if (!isAllowedUrl(url)) return;
    const key = `${type}:${url}`;
    if (seen.has(key)) return;
    seen.add(key);
    media.push({ type, url });
  };
  if (Array.isArray(product?.media) && product.media.length) {
    for (const item of product.media) {
      if (!item) continue;
      add(item.type === "video" ? "video" : "image", item.url);
    }
  } else {
    for (const url of product?.images || []) add("image", url);
    for (const url of product?.videos || []) add("video", url);
  }
  // Keep photos first so a video can never become the product cover.
  // Preserve the original order within photos and within videos.
  return media.filter((item) => item.type === "image").concat(media.filter((item) => item.type === "video"));
}

export function withMedia(product) {
  const media = normalizeMedia(product);
  return {
    ...product,
    media,
    images: media.filter((item) => item.type === "image").map((item) => item.url),
    videos: media.filter((item) => item.type === "video").map((item) => item.url),
  };
}
