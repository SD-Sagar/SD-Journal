/**
 * Browser-only in-memory stale-while-revalidate (SWR) cache scoped to the
 * active authenticated user ID.
 * Always returns undefined / no-ops during SSR to prevent cross-request leaks
 * and React hydration mismatches.
 */

const cacheStore = new Map();
let activeOwnerId = null;

export function syncCacheOwner(userId) {
  if (typeof window === "undefined") return;
  const normalized = userId || null;
  if (activeOwnerId !== normalized) {
    cacheStore.clear();
    activeOwnerId = normalized;
  }
}

export function clearClientCache() {
  if (typeof window === "undefined") return;
  cacheStore.clear();
  activeOwnerId = null;
}

export function getCachedValue(key) {
  if (typeof window === "undefined") return undefined;
  return cacheStore.get(key);
}

export function setCachedValue(key, value) {
  if (typeof window === "undefined") return value;
  cacheStore.set(key, value);
  return value;
}

export function deleteCachedPrefix(prefix) {
  if (typeof window === "undefined") return;
  for (const key of cacheStore.keys()) {
    if (key.startsWith(prefix)) {
      cacheStore.delete(key);
    }
  }
}
