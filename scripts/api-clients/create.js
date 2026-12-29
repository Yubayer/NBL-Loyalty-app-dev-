#!/usr/bin/env node
/**
 * Creates an API client and its first key. Prints the key once and stores only
 * its hash. Runs against DATABASE_URL (from the environment, else .env).
 */
import { ALL_SCOPES, checkEnvironment, main, manage, need, readArgs, requireShop, showKey } from "./lib.js";

const USAGE = `Usage:
  node scripts/api-clients/create.js --shop <shop>.myshopify.com --slug <slug> --name "<App name>" --env test|live [--scopes a,b]

Scopes (default: all): ${ALL_SCOPES.join(", ")}`;

await main(USAGE, async () => {
    const { values } = readArgs(["shop", "slug", "name", "env", "scopes"]);
    need(values, "shop", "slug", "name", "env");
    checkEnvironment(values.env);

    const session = await requireShop(values.shop);
    const { client, key } = await manage.createClient({
        sessionId: session.id,
        name: values.name,
        slug: values.slug,
        scopes: values.scopes ? values.scopes.split(",").map((s) => s.trim()) : ALL_SCOPES,
        environment: values.env,
    });
    console.log(`Created client "${client.name}" (${client.slug}) for ${values.shop}\nScopes: ${client.scopes.join(", ")}`);
    showKey(key);
});
