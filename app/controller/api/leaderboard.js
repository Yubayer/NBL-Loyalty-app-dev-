/**
 * @file controller/api/leaderboard.js
 * @description Ranking by current or lifetime points, cached for 5 minutes.
 */
import prisma from "../../db.server.js";
import { dbRetry } from "../../utils/retry/dbRetry.js";
import { normalizeCustomerGid } from "../customers/normalizeCustomerGid.js";
import { serializeLeaderboardRow } from "./serializers/leaderboard.js";
import { isoTime } from "./serializers/shared.js";
import { createTtlCache } from "./ttlCache.js";
import { parseChoice, parseLimit } from "./validate.js";

const MODULE = "controller/api/leaderboard.js";
const MAX_ROWS = 100;
const FIELD = { points: "points", lifetime: "lifetimePoints" };

const cache = createTtlCache({ ttlMs: 5 * 60 * 1000, maxEntries: 50 });

const loadLeaderboard = async (client, by) => {
    const field = FIELD[by];
    const context = { module: MODULE, shop: client.shop };

    const settings = await dbRetry(
        () => prisma.appSettings.findUnique({ where: { sessionId: client.sessionId }, select: { settings: true } }),
        context
    );
    const listed = settings?.settings?.leaderboardExcludedCustomerIds;
    const excluded = Array.isArray(listed) ? listed.map((id) => normalizeCustomerGid(id)).filter(Boolean) : [];

    const customers = await dbRetry(
        () => prisma.customer.findMany({
            where: {
                sessionId: client.sessionId,
                isBlocked: false,
                ...(excluded.length ? { shopifyId: { notIn: excluded } } : {}),
            },
            orderBy: [{ [field]: "desc" }, { id: "asc" }], // id keeps ties in a stable order
            take: MAX_ROWS,
            select: { shopifyId: true, firstName: true, lastName: true, [field]: true },
        }),
        context
    );
    return { rows: customers.map((c, i) => serializeLeaderboardRow(c, i, field)), asOf: isoTime(new Date()) };
};

export const getLeaderboard = async ({ client, query }) => {
    const by = parseChoice("by", query.get("by"), ["points", "lifetime"]);
    const limit = parseLimit(query.get("limit"), { fallback: 25, max: MAX_ROWS });

    // The full top 100 is cached, so every limit is served from one query.
    const key = `${client.sessionId}:${by}`;
    let board = cache.get(key);
    if (!board) {
        board = await loadLeaderboard(client, by);
        cache.set(key, board);
    }
    return { by, data: board.rows.slice(0, limit), asOf: board.asOf };
};
