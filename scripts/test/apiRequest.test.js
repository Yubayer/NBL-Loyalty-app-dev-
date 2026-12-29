/**
 * @file scripts/test/apiRequest.test.js
 * @description Unit tests for the /api/v1 building blocks that need no
 * database: keys, scopes, rate limits, cursors, validation, errors, caching.
 */

import { SCOPES, apiKeyRecord, currentKeyEnvironment, generateApiKey, hashApiKey, isKeyUsable, readBearerKey } from "../../app/controller/api/apiKeys.js";
import { ApiError, apiError, requestIdFor, toApiError } from "../../app/controller/api/apiResponse.js";
import { decodeCursor, encodeCursor } from "../../app/controller/api/cursor.js";
import { RATE_LIMITS, enforceRateLimit } from "../../app/controller/api/rateLimit.js";
import { createTtlCache } from "../../app/controller/api/ttlCache.js";
import { parseChoice, parseCustomerId, parseEmailBody, parseLimit, parseSince } from "../../app/controller/api/validate.js";
import { suite, check, checkEqual } from "./lib/assert.js";

/** The ApiError code `fn` throws, or "no error". */
const codeOf = async (fn) => {
    try {
        await fn();
        return "no error";
    } catch (error) {
        return error instanceof ApiError ? error.code : `unexpected ${error?.name}`;
    }
};
const body = (value) => new Request("http://x/", { method: "POST", body: typeof value === "string" ? value : JSON.stringify(value) });

export async function run() {
    await suite("API keys", async () => {
        const key = generateApiKey("test");
        const record = apiKeyRecord(key);
        const usable = { ...record, revokedAt: null, apiClient: { isActive: true } };

        await check("a key has the documented format", () => /^nbl_test_[A-Za-z0-9_-]{43}$/.test(key));
        await check("two keys are never the same", () => generateApiKey("live") !== generateApiKey("live"));
        await check("only a hash and a 12-character prefix are stored", () =>
            record.keyHash === hashApiKey(key) && record.keyHash.length === 64 && record.keyPrefix === key.slice(0, 12) && !JSON.stringify(record).includes(key));

        await checkEqual("a bearer key is read", readBearerKey(`Bearer ${key}`, "test"), key);
        await checkEqual("a test key is refused by a live deployment", readBearerKey(`Bearer ${key}`, "live"), null);
        await checkEqual("missing, malformed and non-bearer headers are refused",
            [null, "", key, `Basic ${key}`, "Bearer nbl_test_short", `Bearer ${key}x`].map((h) => readBearerKey(h, "test")), Array(6).fill(null));

        await check("an active key is usable", () => isKeyUsable(usable, "test"));
        await check("a revoked key is not", () => !isKeyUsable({ ...usable, revokedAt: new Date() }, "test"));
        await check("a disabled client's key is not", () => !isKeyUsable({ ...usable, apiClient: { isActive: false } }, "test"));
        await check("a stored test key is not usable as live", () => !isKeyUsable(usable, "live"));
        await check("an unknown key is not", () => !isKeyUsable(null, "test"));

        await checkEqual("production accepts live keys unless it says it is a sandbox",
            [currentKeyEnvironment({ NODE_ENV: "production" }), currentKeyEnvironment({ NODE_ENV: "production", API_KEY_ENVIRONMENT: "test" }), currentKeyEnvironment({}), currentKeyEnvironment({ NODE_ENV: "production", API_KEY_ENVIRONMENT: "typo" })],
            ["live", "test", "test", "live"]);
        await checkEqual("the four scopes", Object.values(SCOPES), ["customers:read", "customers:lookup", "leaderboard:read", "catalogue:read"]);
    });

    await suite("API rate limits", async () => {
        for (let i = 0; i < RATE_LIMITS.lookup; i++) enforceRateLimit("unit-a", "lookup");
        await checkEqual("the 31st lookup in a minute is refused", await codeOf(() => enforceRateLimit("unit-a", "lookup")), "RATE_LIMITED");
        await checkEqual("another client is not affected", await codeOf(() => enforceRateLimit("unit-b", "lookup")), "no error");
        await checkEqual("the client's other endpoints are not affected", await codeOf(() => enforceRateLimit("unit-a")), "no error");
        await check("Retry-After is whole seconds within the minute", () => {
            try { enforceRateLimit("unit-a", "lookup"); } catch (e) { const s = Number(e.headers["Retry-After"]); return Number.isInteger(s) && s >= 1 && s <= 60; }
            return false;
        });
    });

    await suite("API cursors and parameters", async () => {
        await checkEqual("a cursor survives the round trip", decodeCursor(encodeCursor(47950)), 47950);
        await checkEqual("matches the documented example", encodeCursor(47950), "eyJpZCI6NDc5NTB9");
        await checkEqual("no cursor means the first page", decodeCursor(null), null);
        for (const bad of ["", "abc", encodeCursor("1"), encodeCursor(-1), encodeCursor(1.5), encodeCursor(99999999999), Buffer.from("null").toString("base64url")]) {
            await checkEqual(`cursor "${bad}" is refused`, await codeOf(() => decodeCursor(bad)), "INVALID_REQUEST");
        }

        const gid = "gid://shopify/Customer/7012345678901";
        await checkEqual("numeric IDs and GIDs both become the GID", [parseCustomerId("7012345678901"), parseCustomerId(gid)], [gid, gid]);
        for (const bad of [undefined, "", "abc", "gid://shopify/Order/1", "1 OR 1=1", `${gid}/x`]) {
            await checkEqual(`customer ID "${bad}" is refused`, await codeOf(() => parseCustomerId(bad)), "INVALID_REQUEST");
        }

        const options = { fallback: 25, max: 100 };
        await checkEqual("limit: default, lowest, highest", [parseLimit(null, options), parseLimit("1", options), parseLimit("100", options)], [25, 1, 100]);
        for (const bad of ["0", "101", "-1", "1.5", "ten", ""]) await checkEqual(`limit "${bad}" is refused`, await codeOf(() => parseLimit(bad, options)), "INVALID_REQUEST");

        await checkEqual("since is read", parseSince("2026-12-01T00:00:00Z"), new Date("2026-12-01T00:00:00Z"));
        for (const bad of ["yesterday", "1", "2026-13-01", ""]) await checkEqual(`since "${bad}" is refused`, await codeOf(() => parseSince(bad)), "INVALID_REQUEST");
        await checkEqual("by defaults to the first choice", parseChoice("by", null, ["points", "lifetime"]), "points");
        await checkEqual("by refuses anything else", await codeOf(() => parseChoice("by", "email", ["points", "lifetime"])), "INVALID_REQUEST");
    });

    await suite("API lookup body", async () => {
        await checkEqual("the email is trimmed and lower-cased", await parseEmailBody(body({ email: "  Member@Example.COM " })), "member@example.com");
        for (const bad of ["", "not json", "null", "[]", {}, { email: 5 }, { email: "no-at-sign" }, { email: "a@b" }, { email: "a b@c.co" }, { email: `${"a".repeat(250)}@b.co` }, "x".repeat(20000)]) {
            await checkEqual(`refused: ${JSON.stringify(bad).slice(0, 40)}`, await codeOf(() => parseEmailBody(body(bad))), "INVALID_REQUEST");
        }
    });

    await suite("API errors and request IDs", async () => {
        const withId = (id) => requestIdFor(new Request("http://x/", { headers: id ? { "X-Request-Id": id } : {} }));
        await checkEqual("a caller's request ID is kept", withId("req_8f2c1d"), "req_8f2c1d");
        await check("a missing or unsafe one is replaced", () => [undefined, "a b", "x".repeat(65), "{\"a\":1}"].every((id) => /^req_[0-9a-f]{16}$/.test(withId(id))));

        const response = apiError(new ApiError("CUSTOMER_NOT_FOUND", "No loyalty record for this customer."), "req_1");
        await checkEqual("the documented error shape", { status: response.status, id: response.headers.get("X-Request-Id"), body: await response.json() },
            { status: 404, id: "req_1", body: { error: { code: "CUSTOMER_NOT_FOUND", message: "No loyalty record for this customer.", requestId: "req_1" } } });

        const secret = toApiError(new Error("SELECT * FROM secrets"));
        await checkEqual("an unexpected error reveals nothing", [secret.status, secret.message], [500, "Something went wrong."]);
        await checkEqual("a lost database connection is 503", [toApiError({ code: "P1001" }).status, toApiError({ name: "PrismaClientInitializationError" }).status], [503, 503]);
    });

    await suite("API cache", async () => {
        const cache = createTtlCache({ ttlMs: 1000, maxEntries: 2 });
        cache.set("a", 1, 0);
        await checkEqual("kept until the age limit, then dropped", [cache.get("a", 999), cache.get("a", 1000)], [1, undefined]);
        cache.set("a", 1, 0); cache.set("b", 2, 0); cache.set("c", 3, 0);
        await checkEqual("the oldest entry goes when full", [cache.get("a", 1), cache.get("b", 1), cache.get("c", 1)], [undefined, 2, 3]);
    });
}
