/** Shared by the API client scripts: arguments, database and key creation. */
import { parseArgs } from "node:util";
import "dotenv/config"; // never overrides a DATABASE_URL that is already set
import { ALL_SCOPES, KEY_ENVIRONMENTS, MAX_ACTIVE_KEYS, apiKeyRecord, generateApiKey } from "../../app/controller/api/apiKeys.js";

export { ALL_SCOPES };
export const { default: prisma } = await import("../../app/db.server.js");

export class UsageError extends Error {}

export const readArgs = (names) => {
    try {
        return parseArgs({ allowPositionals: true, options: Object.fromEntries(names.map((n) => [n, { type: "string" }])) });
    } catch (error) {
        throw new UsageError(error.message);
    }
};

export const need = (values, ...names) => {
    for (const name of names) if (!values[name]) throw new UsageError(`--${name} is required.`);
};

/** A live key in a local database, or a typo, is always a mistake. */
export const checkEnvironment = (environment) => {
    if (!KEY_ENVIRONMENTS.includes(environment)) throw new UsageError("--env must be live or test.");
    const host = new URL(process.env.DATABASE_URL).hostname;
    if (environment === "live" && /^(localhost|127\.0\.0\.1|\[?::1\]?)$/.test(host)) {
        throw new UsageError("Refusing to create a live key in a local database. Use --env test.");
    }
    console.log(`Database host: ${host}`);
};

export const requireShop = async (shop) => {
    const session = await prisma.session.findUnique({ where: { shop }, select: { id: true } });
    if (!session) throw new UsageError(`The app is not installed on ${shop} in this database.`);
    return session;
};

export const newKey = (environment) => {
    const key = generateApiKey(environment);
    return { key, record: apiKeyRecord(key) };
};

export const assertRoomForKey = (activeKeys) => {
    if (activeKeys >= MAX_ACTIVE_KEYS) throw new UsageError(`This client already has ${MAX_ACTIVE_KEYS} active keys. Revoke one first.`);
};

export const showKey = (key) =>
    console.log(`\nAPI key (shown once, it can't be recovered):\n\n  ${key}\n\nSend it privately. Never put it in a shared channel, a browser or a repository.\n`);

export const main = async (usage, run) => {
    try {
        await run();
    } catch (error) {
        if (error instanceof UsageError) console.error(`\n${error.message}\n\n${usage}\n`);
        else console.error(error);
        process.exitCode = 1;
    } finally {
        await prisma.$disconnect();
    }
};
