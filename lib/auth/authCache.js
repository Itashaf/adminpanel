// Short-lived, per-server-instance cache for the lookups that identify "who is signed in" (the User and
// Role rows, a Teacher's class list, a Parent's linked children, an admin's profile and school name).
// Without it every request re-reads them, 2 to 4 queries before the page's own work starts.
//
// How long a change can take to show up: at most TTL_MS (20 seconds), the same bound
// lib/auth/sessionStatus.js already has for a deactivated account. A write that changes who someone is
// (profile, role, status, class assignments, linked children) also calls clearAuthCache(), so on the
// same server instance it shows up at once; another instance picks it up within TTL_MS.
const TTL_MS = 20 * 1000;
const MAX_ENTRIES = 500;
const store = globalThis.__AUTH_CACHE__ ?? (globalThis.__AUTH_CACHE__ = new Map());

function prune(now) {
  for (const [key, entry] of store) if (now - entry.at >= TTL_MS) store.delete(key);
  // Still too big (many distinct users inside 20 s): drop the oldest.
  while (store.size > MAX_ENTRIES) store.delete(store.keys().next().value);
}

// Runs `load` at most once per key per TTL (concurrent callers share the one in-flight promise). A
// failed load, or a null answer, is not kept, so an account that is not there yet is looked up again.
export function cachedLookup(key, load) {
  const now = Date.now();
  const hit = store.get(key);
  if (hit && now - hit.at < TTL_MS) return hit.promise;
  if (store.size >= MAX_ENTRIES) prune(now);
  const promise = Promise.resolve(load()).then(
    (value) => {
      if (value == null && store.get(key)?.promise === promise) store.delete(key);
      return value;
    },
    (err) => {
      if (store.get(key)?.promise === promise) store.delete(key);
      throw err;
    }
  );
  store.set(key, { at: now, promise });
  return promise;
}

// Same as cachedLookup, but every caller gets its own copy, for answers a caller might modify.
export async function cachedLookupCopy(key, load) {
  const value = await cachedLookup(key, load);
  return value == null ? value : structuredClone(value);
}

export function clearAuthCache() {
  store.clear();
}
