/**
 * @file controller/api/catalogue.js
 * @description Active earning rules, vouchers and prizes, cached for 5 minutes.
 */
import prisma from "../../db.server.js";
import { logger } from "../../utils/logger.js";
import { dbRetry } from "../../utils/retry/dbRetry.js";
import getShopCurrencyCached from "../../utils/shopCurrencyCache.server.js";
import { serializeEarningRule, serializePrize, serializeVoucherRule } from "./serializers/catalogue.js";
import { getAdmin, withTimeout } from "./shopifyAdmin.js";
import { createTtlCache } from "./ttlCache.js";

const MODULE = "controller/api/catalogue.js";
const cache = createTtlCache({ ttlMs: 5 * 60 * 1000, maxEntries: 50 });

/** null when Shopify is unavailable: titles then show the amount without a symbol. */
const shopCurrency = async (shop) => {
    try {
        return await withTimeout(getAdmin(shop).then((admin) => getShopCurrencyCached(admin, shop)));
    } catch (error) {
        logger.warn(MODULE, "Shop currency unavailable", { shop, error: error?.message });
        return null;
    }
};

export const getCatalogue = async ({ client }) => {
    const hit = cache.get(client.sessionId);
    if (hit) return hit;

    const where = { sessionId: client.sessionId, isActive: true };
    const [currencyCode, rules, vouchers, prizes] = await Promise.all([
        shopCurrency(client.shop),
        ...[
            () => prisma.pointsRule.findMany({ where, orderBy: { id: "asc" }, include: { event: true } }),
            () => prisma.rewardRule.findMany({ where, orderBy: [{ pointsCost: "asc" }, { id: "asc" }] }),
            () => prisma.physicalPrize.findMany({ where, orderBy: [{ pointsCost: "asc" }, { id: "asc" }] }),
        ].map((read) => dbRetry(read, { module: MODULE, shop: client.shop })),
    ]);

    const catalogue = {
        earningRules: rules.map(serializeEarningRule),
        vouchers: vouchers.map((rule) => serializeVoucherRule(rule, currencyCode)),
        prizes: prizes.map(serializePrize),
    };
    if (currencyCode) cache.set(client.sessionId, catalogue); // don't keep titles without a symbol
    return catalogue;
};
