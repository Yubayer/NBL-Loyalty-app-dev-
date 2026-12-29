/**
 * @file controller/api/shopifyAdmin.js
 * @description Shopify Admin API access for /api/v1.
 *
 * unauthenticated.admin(shop) reads the session and, when the offline token is
 * about to expire, refreshes it. Webhook jobs run one at a time, but API calls
 * arrive in parallel, so without sharing they could all refresh the same token
 * at once. One lookup is shared by every caller and reused for a short time.
 */
import { unauthenticated } from "shopify-server";
import { callShopifyGraphql } from "../../utils/shopifyGraphql.js";
import { withRetry } from "../../utils/retry/withRetry.js";
import { createTtlCache } from "./ttlCache.js";

const MODULE = "controller/api/shopifyAdmin.js";
const TIMEOUT_MS = 5000;

const admins = createTtlCache({ ttlMs: 60 * 1000, maxEntries: 50 });

export const getAdmin = (shop) => {
    const shared = admins.get(shop);
    if (shared) return shared;

    const pending = unauthenticated.admin(shop).then(({ admin }) => admin);
    admins.set(shop, pending);
    pending.catch(() => admins.clear()); // never reuse a failed lookup
    return pending;
};

/** Rejects if Shopify takes too long, so a slow Shopify can't hold API callers. */
export const withTimeout = (promise, ms = TIMEOUT_MS) => {
    let timer;
    const timeout = new Promise((_, reject) => {
        timer = setTimeout(() => reject(new Error("Shopify request timed out")), ms);
    });
    return Promise.race([promise, timeout]).finally(() => clearTimeout(timer));
};

/**
 * Runs one Admin API query and returns its `data`. Throws on any failure.
 * The thrown message never repeats Shopify's own, which could echo a variable
 * such as an email address into the logs.
 */
export const queryShopify = (shop, query, variables) =>
    withTimeout(
        withRetry(
            async () => {
                let result;
                try {
                    result = await callShopifyGraphql(await getAdmin(shop), query, variables);
                } catch (error) {
                    admins.clear(); // the token may have been replaced or revoked
                    throw new Error(error?.message === "Throttled" ? "Throttled" : "Shopify request failed");
                }
                if (result?.errors?.length || !result?.data) throw new Error("Shopify rejected the query");
                return result.data;
            },
            { maxAttempts: 2, baseDelayMs: 300, retryableErrors: ["Throttled", "Shopify request failed"], context: { shop, module: MODULE } }
        )
    );
