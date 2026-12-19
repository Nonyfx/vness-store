const LOCAL_HOST = /^(localhost|127\.0\.0\.1|0\.0\.0\.0|\[::1\])(:\d+)?$/i;

function usableOrigin(value) {
  if (!value) return "";
  try {
    const url = new URL(value);
    if (url.protocol !== "https:" && url.protocol !== "http:") return "";
    return LOCAL_HOST.test(url.host) ? "" : url.origin;
  } catch {
    return "";
  }
}

// Behind the preview proxy the request URL is the sandbox address (localhost:3000),
// so the browser-facing origin has to come from the configured site URL or the request headers.
export function publicOrigin(req) {
  const configured = (process.env.NEXT_PUBLIC_SITE_URL || "").trim().replace(/\/+$/, "");
  if (configured) return configured;
  const origin = usableOrigin(req.headers.get("origin"));
  if (origin) return origin;
  const forwardedHost = (req.headers.get("x-forwarded-host") || "").split(",")[0].trim();
  const forwardedProto = (req.headers.get("x-forwarded-proto") || "").split(",")[0].trim() || "https";
  if (forwardedHost && !LOCAL_HOST.test(forwardedHost)) return `${forwardedProto}://${forwardedHost}`;
  return new URL(req.url).origin;
}
