#!/usr/bin/env node
/**
 * Lists, adds or revokes a client's API keys. To replace a key without
 * downtime: add a second key, move the calling app to it, then revoke the first.
 */
import { UsageError, checkEnvironment, main, manage, need, readArgs, requireShop, showKey } from "./lib.js";

const USAGE = `Usage:
  node scripts/api-clients/keys.js list   --shop <shop>.myshopify.com --slug <slug>
  node scripts/api-clients/keys.js add    --shop <shop>.myshopify.com --slug <slug> --env test|live
  node scripts/api-clients/keys.js revoke --shop <shop>.myshopify.com --slug <slug> --id <key id from list>`;

await main(USAGE, async () => {
    const { values, positionals: [command] } = readArgs(["shop", "slug", "env", "id"]);
    if (!["list", "add", "revoke"].includes(command)) throw new UsageError("Choose list, add or revoke.");
    need(values, "shop", "slug");

    const session = await requireShop(values.shop);
    const client = await manage.findClientBySlug(session.id, values.slug);
    const target = { sessionId: session.id, clientId: client.id };

    if (command === "list") {
        console.log(`${client.name} (${client.slug}), ${client.isActive ? "active" : "disabled"}, scopes: ${client.scopes.join(", ")}`);
        console.table(client.keys.map((k) => ({
            id: k.id, prefix: k.keyPrefix, env: k.environment, created: k.createdAt.toISOString(),
            lastUsed: k.lastUsedAt?.toISOString() ?? "never", revoked: k.revokedAt?.toISOString() ?? "no",
        })));
    } else if (command === "add") {
        need(values, "env");
        checkEnvironment(values.env);
        const { key } = await manage.addKey({ ...target, environment: values.env });
        showKey(key);
    } else {
        need(values, "id");
        await manage.revokeKey({ ...target, keyId: Number(values.id) || 0 });
        console.log(`Key ${values.id} revoked. It stops working immediately.`);
    }
});
