/**
 * @file controller/api/apiKeys.js
 * @description Pure rules for API keys: format, hashing, scopes, and whether a
 * stored key may be used. No database access — shared by the request
 * authentication and the scripts in scripts/api-clients/.
 */
import { createHash, randomBytes } from "node:crypto";

export const SCOPES = {
    CUSTOMERS_READ: "customers:read",
    CUSTOMERS_LOOKUP: "customers:lookup",
    LEADERBOARD_READ: "leaderboard:read",
    CATALOGUE_READ: "catalogue:read",
};
export const ALL_SCOPES = Object.values(SCOPES);

export const KEY_ENVIRONMENTS = ["live", "test"];
export const MAX_ACTIVE_KEYS = 2;

// 32 random bytes in base64url are always 43 characters.
const KEY_PATTERN = /^nbl_(live|test)_[A-Za-z0-9_-]{43}$/;

/** @returns {string} A new key. Show it once; only its hash is ever stored. */
export const generateApiKey = (environment) => {
    if (!KEY_ENVIRONMENTS.includes(environment)) throw new Error(`Unknown key environment: ${environment}`);
    return `nbl_${environment}_${randomBytes(32).toString("base64url")}`;
};

export const hashApiKey = (key) => createHash("sha256").update(key).digest("hex");

/** The database fields for a new key. */
export const apiKeyRecord = (key) => ({
    keyHash: hashApiKey(key),
    keyPrefix: key.slice(0, 12),
    environment: key.match(KEY_PATTERN)[1],
});

/**
 * Which keys this deployment accepts. Production needs no setting; a sandbox
 * also runs with NODE_ENV=production, so it must set API_KEY_ENVIRONMENT=test.
 */
export const currentKeyEnvironment = (env = process.env) =>
    KEY_ENVIRONMENTS.includes(env.API_KEY_ENVIRONMENT)
        ? env.API_KEY_ENVIRONMENT
        : env.NODE_ENV === "production" ? "live" : "test";

/**
 * Reads the key from an Authorization header. Returns null unless it is a
 * well-formed key for this environment, so junk never reaches the database.
 */
export const readBearerKey = (header, environment) => {
    const key = header?.match(/^Bearer +(\S+)$/i)?.[1];
    return key?.match(KEY_PATTERN)?.[1] === environment ? key : null;
};

/** Whether a stored key (with its apiClient) may be used in this environment. */
export const isKeyUsable = (record, environment) =>
    Boolean(record && !record.revokedAt && record.environment === environment && record.apiClient?.isActive);
