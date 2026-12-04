/**
 * Safe URL parsing and normalization utilities for Bookmark Saver.
 */

export function ensureHttpProtocol(rawUrl) {
  const trimmed = (rawUrl || "").trim();
  if (!trimmed) return "";
  if (/^https?:\/\//i.test(trimmed)) return trimmed;
  return `https://${trimmed}`;
}

export function isSafeExternalUrl(rawUrl) {
  try {
    const parsed = new URL(rawUrl);
    return parsed.protocol === "http:" || parsed.protocol === "https:";
  } catch {
    return false;
  }
}

export function normalizeBookmarkUrl(rawUrl) {
  const withProto = ensureHttpProtocol(rawUrl);
  const parsed = new URL(withProto);
  if (parsed.protocol !== "http:" && parsed.protocol !== "https:") {
    throw new Error("Only http and https URLs are supported.");
  }

  parsed.hash = "";
  const hostname = parsed.hostname.toLowerCase().replace(/^www\./, "");
  const pathname =
    parsed.pathname.length > 1 ? parsed.pathname.replace(/\/+$/, "") : parsed.pathname;

  // Sort query parameters for consistent duplicate detection
  const params = Array.from(parsed.searchParams.entries()).sort(([a], [b]) =>
    a.localeCompare(b)
  );
  const search = params.length
    ? `?${new URLSearchParams(params).toString()}`
    : "";

  return `${parsed.protocol}//${hostname}${pathname}${search}`;
}

export function getDomainFromUrl(rawUrl) {
  try {
    const parsed = new URL(ensureHttpProtocol(rawUrl));
    return parsed.hostname.replace(/^www\./, "");
  } catch {
    return rawUrl;
  }
}
