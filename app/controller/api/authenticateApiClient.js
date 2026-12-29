/**
 * @file controller/api/authenticateApiClient.js
 * @description Resolves the bearer key of an /api/v1 request to its client,
 * shop and scopes.
 */
import prisma from "../../db.server.js";
import { logger } from "../../utils/logger.js";
import { dbRetry } from "../../utils/retry/dbRetry.js";
import { ApiError } from "./apiResponse.js";
import { currentKeyEnvironment, hashApiKey, isKeyUsable, readBearerKey } from "./apiKeys.js";

const MODULE = "controller/api/authenticateApiClient.js";
const LAST_USED_INTERVAL_MS = 60 * 1000;

/** Records use at most once a minute. Never delays or fails the request. */
const touchLastUsed = (key) => {
    const staleBefore = new Date(Date.now() - LAST_USED_INTERVAL_MS);
    if (key.lastUsedAt && key.lastUsedAt > staleBefore) return;
    prisma.apiKey
        .updateMany({
            where: { id: key.id, OR: [{ lastUsedAt: null }, { lastUsedAt: { lte: staleBefore } }] },
            data: { lastUsedAt: new Date() },
        })
        .catch((error) => logger.warn(MODULE, "Could not update lastUsedAt", { keyId: key.id, error: error?.message }));
};

/**
 * The reason for a refusal is deliberately not given: missing, unknown,
 * revoked, disabled and wrong-environment keys all look the same.
 *
 * @returns {Promise<{ id: number, name: string, scopes: string[], sessionId: string, shop: string }>}
 */
export const authenticateApiClient = async (request) => {
    const environment = currentKeyEnvironment();
    const rawKey = readBearerKey(request.headers.get("Authorization"), environment);

    const key = rawKey && await dbRetry(
        () =>
            prisma.apiKey.findUnique({
                where: { keyHash: hashApiKey(rawKey) },
                select: {
                    id: true, environment: true, revokedAt: true, lastUsedAt: true,
                    apiClient: {
                        select: {
                            id: true, name: true, scopes: true, isActive: true, sessionId: true,
                            session: { select: { shop: true } },
                        },
                    },
                },
            }),
        { module: MODULE }
    );

    if (!isKeyUsable(key, environment)) {
        throw new ApiError("UNAUTHORIZED", "The API key is missing, unknown or revoked.", { "WWW-Authenticate": "Bearer" });
    }

    touchLastUsed(key);
    const { id, name, scopes, sessionId, session } = key.apiClient;
    return { id, name, scopes, sessionId, shop: session.shop };
};

export const requireScope = (client, scope) => {
    if (!client.scopes.includes(scope)) throw new ApiError("FORBIDDEN", `This key does not have the ${scope} scope.`);
};
