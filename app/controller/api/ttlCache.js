/**
 * @file controller/api/ttlCache.js
 * @description Small in-memory cache with an age limit and a size limit.
 */
export const createTtlCache = ({ ttlMs, maxEntries = 5000 }) => {
    const entries = new Map();
    return {
        get(key, now = Date.now()) {
            const hit = entries.get(key);
            if (!hit) return undefined;
            if (now - hit.at < ttlMs) return hit.value;
            entries.delete(key);
            return undefined;
        },
        set(key, value, now = Date.now()) {
            entries.delete(key);
            // Map keeps insertion order, so the first key is the oldest entry.
            if (entries.size >= maxEntries) entries.delete(entries.keys().next().value);
            entries.set(key, { value, at: now });
        },
        clear: () => entries.clear(),
    };
};
