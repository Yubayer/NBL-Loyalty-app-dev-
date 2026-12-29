/**
 * @file controller/api/membershipFromTags.js
 * @description Shopify customer tags to { active, tier, plan }. Pure.
 */

/** Shopify tags are not case-sensitive. A tier tag wins over member:none. */
export const membershipFromTags = (tags) => {
    const has = new Set((tags ?? []).map((tag) => tag.trim().toLowerCase()));
    const tier = ["tier_two", "tier_one"].find((name) => has.has(`member:${name}`)) ?? null;
    const plan = has.has("yearly_sub") ? "yearly" : has.has("monthly_sub") ? "monthly" : null;
    return { active: tier !== null, tier, plan, source: "shopify_tags" };
};
