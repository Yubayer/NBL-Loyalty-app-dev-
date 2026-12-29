import prisma from "../../db.server.js";
import { normalizeCustomerGid } from "../customers/normalizeCustomerGid.js";

/**
 * Customers left out of the API leaderboard (staff and demo accounts), stored
 * as GIDs in AppSettings.settings.leaderboardExcludedCustomerIds.
 *
 * @param {string} shop
 * @returns {Promise<string[]>}
 */
export async function getLeaderboardExclusions(shop) {
    const row = await prisma.appSettings.findUnique({ where: { shop }, select: { settings: true } });
    const listed = row?.settings?.leaderboardExcludedCustomerIds;
    return Array.isArray(listed) ? listed.map((id) => normalizeCustomerGid(id)).filter(Boolean) : [];
}

/** Saves the whole list, keeping every other setting in the shared JSON. */
export async function saveLeaderboardExclusions({ shop, sessionId, customerGids }) {
    const row = await prisma.appSettings.findUnique({ where: { shop }, select: { settings: true } });
    const settings = { ...(row?.settings || {}), leaderboardExcludedCustomerIds: [...new Set(customerGids)] };
    await prisma.appSettings.upsert({ where: { shop }, update: { settings }, create: { shop, sessionId, settings } });
}
