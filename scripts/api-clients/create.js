#!/usr/bin/env node
/**
 * Creates an API client and its first key. Prints the key once and stores only
 * its hash. Runs against DATABASE_URL (from the environment, else .env).
 */
import { ALL_SCOPES, UsageError, checkEnvironment, main, need, newKey, prisma, readArgs, requireShop, showKey } from "./lib.js";

const USAGE = `Usage:
  node scripts/api-clients/create.js --shop <shop>.myshopify.com --slug <slug> --name "<App name>" --env test|live [--scopes a,b]

Scopes (default: all): ${ALL_SCOPES.join(", ")}`;

await main(USAGE, async () => {
    const { values } = readArgs(["shop", "slug", "name", "env", "scopes"]);
    need(values, "shop", "slug", "name", "env");
    if (!/^[a-z0-9][a-z0-9-]{1,39}$/.test(values.slug)) throw new UsageError("--slug must be 2 to 40 lower-case letters, digits or hyphens.");
    const scopes = values.scopes ? [...new Set(values.scopes.split(",").map((s) => s.trim()))] : ALL_SCOPES;
    const unknown = scopes.filter((s) => !ALL_SCOPES.includes(s));
    if (unknown.length) throw new UsageError(`Unknown scope: ${unknown.join(", ")}`);
    checkEnvironment(values.env);

    const session = await requireShop(values.shop);
    if (await prisma.apiClient.findUnique({ where: { sessionId_slug: { sessionId: session.id, slug: values.slug } } })) {
        throw new UsageError(`Client "${values.slug}" already exists. Use keys.js add to give it another key.`);
    }
    const { key, record } = newKey(values.env);
    await prisma.apiClient.create({
        data: { slug: values.slug, name: values.name, scopes, sessionId: session.id, keys: { create: record } },
    });
    console.log(`Created client "${values.name}" (${values.slug}) for ${values.shop}\nScopes: ${scopes.join(", ")}`);
    showKey(key);
});
