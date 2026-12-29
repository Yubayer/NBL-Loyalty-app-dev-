/**
 * @file controller/api/membership.js
 * @description A customer's membership, read live from Shopify and cached for
 * 60 seconds.
 */
import { logger } from "../../utils/logger.js";
import { membershipFromTags } from "./membershipFromTags.js";
import { queryShopify } from "./shopifyAdmin.js";
import { createTtlCache } from "./ttlCache.js";

const MODULE = "controller/api/membership.js";

const cache = createTtlCache({ ttlMs: 60 * 1000 });

/**
 * @returns {Promise<Object|null>} null means unknown (Shopify unavailable or the
 *   customer no longer exists there) — never "not a member". Not cached.
 */
export const getMembership = async (shop, customerGid) => {
    const key = `${shop}:${customerGid}`;
    const hit = cache.get(key);
    if (hit) return hit;

    try {
        const data = await queryShopify(
            shop,
            `#graphql
            query ApiCustomerTags($id: ID!) {
                customer(id: $id) {
                    tags
                }
            }`,
            { id: customerGid }
        );
        if (!data.customer) return null;
        const membership = membershipFromTags(data.customer.tags);
        cache.set(key, membership);
        return membership;
    } catch (error) {
        logger.warn(MODULE, "Membership unavailable, returning null", { shop, customerGid, error: error?.message });
        return null;
    }
};
