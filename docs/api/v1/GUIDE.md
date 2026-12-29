# Loyalty API v1: guide for client developers

Read a customer's points, membership, vouchers, referrals and more from your own server. The API is read-only. The full contract is [openapi.yaml](openapi.yaml), which you can open in Postman, Insomnia or Swagger UI.

## What the API can and can't do

| Your app can | Scope |
| --- | --- |
| Find a customer's Shopify ID from their exact email address | `customers:lookup` |
| Read a customer's name, email, points balance, lifetime points and membership | `customers:read` |
| Read their points history, all of it or only what is new since a date | `customers:read` |
| Read their vouchers, with codes and status, and their prize claims, with tracking | `customers:read` |
| Read their referral code, the friends they referred and the points they earned | `customers:read` |
| Read their Appstle cancellations and when their points will be reset | `customers:read` |
| Read the leaderboard, by current balance or lifetime points | `leaderboard:read` |
| Read the earning rules, vouchers and prizes on offer | `catalogue:read` |

| Your app can't | Instead |
| --- | --- |
| Add, remove or adjust points | Staff do this in the loyalty app |
| Redeem points, create or cancel a voucher, or claim a prize | Send the member to the loyalty widget on the store |
| Change a customer, a membership, a referral or any setting | Staff do this in the loyalty app or in Shopify |
| Get a list of all customers, or search by name or phone | Look up one customer at a time, by email or customer ID |
| Get notified when something changes | Ask for new activity with `transactions?since=…` |
| Read order details or order history | You get order IDs only. Read the orders from Shopify. |
| Read a membership's renewal or next billing date | Not available in v1 |
| See cancellations made in NB Memberships | Not recorded by the loyalty app. Only Appstle cancellations are. |
| Read XP or levels | Not available in v1 |
| Call the API from a browser or mobile app | Call it from your server and pass on only what the member needs |

## Before you start

You need three things from the loyalty app team:

1. A base URL
2. An API key: `nbl_test_…` for the sandbox or `nbl_live_…` for production
3. The scopes your key has: `customers:read`, `customers:lookup`, `leaderboard:read`, `catalogue:read`

Keep the key on your server, in an environment variable or secret store. Never put it in browser code, a mobile app or a repository.

## Your first call

```bash
export LOYALTY_API_URL="https://your-base-url"
export LOYALTY_API_KEY="nbl_test_..."

curl "$LOYALTY_API_URL/api/v1/catalogue" -H "Authorization: Bearer $LOYALTY_API_KEY"
```

A 200 with `earningRules`, `vouchers` and `prizes` means that the URL and key work. A 401 means the key is wrong, revoked, or for the other environment.

## Find the customer ID

Every customer call needs the Shopify customer ID.

- **If members sign in with Shopify's Customer Account API,** you already have it.
- **Otherwise,** first confirm that the member owns their email address, with a link or code. Then look it up once and save the ID. Emails can change, so don't look up by email every time.

A 404 from the lookup means that no Shopify customer has that email. `enrolled: false` means that the customer exists but has no loyalty record yet.

## A small client for Node.js 18 or later

It retries when that is safe, and reads every page of the points history.

```js
// loyalty.mjs
const { LOYALTY_API_URL, LOYALTY_API_KEY } = process.env;

export class LoyaltyError extends Error {
    constructor(status, { code, message, requestId }) {
        super(`${code}: ${message} (request ${requestId})`);
        Object.assign(this, { status, code, requestId });
    }
}

async function call(path, options = {}, attempt = 1) {
    const response = await fetch(`${LOYALTY_API_URL}/api/v1${path}`, {
        ...options,
        headers: { Authorization: `Bearer ${LOYALTY_API_KEY}`, "Content-Type": "application/json" },
        signal: AbortSignal.timeout(15000),
    });
    if (response.ok) return response.json();

    if ([429, 503].includes(response.status) && attempt < 3) {
        const seconds = Number(response.headers.get("Retry-After")) || attempt * 2;
        await new Promise((resolve) => setTimeout(resolve, seconds * 1000));
        return call(path, options, attempt + 1);
    }
    const body = await response.json().catch(() => ({}));
    throw new LoyaltyError(response.status, body.error ?? { code: "UNKNOWN", message: response.statusText });
}

const customerPath = (id) => `/customers/${encodeURIComponent(id)}`;

export const lookup = (email) => call("/customers/lookup", { method: "POST", body: JSON.stringify({ email }) });
export const getRewards = (id) => call(`${customerPath(id)}/rewards`);
export const getLeaderboard = (by = "points", limit = 25) => call(`/leaderboard?by=${by}&limit=${limit}`);

/** null when the customer has no loyalty record. */
export async function getCustomer(id) {
    try {
        return await call(customerPath(id));
    } catch (error) {
        if (error.code === "CUSTOMER_NOT_FOUND") return null;
        throw error;
    }
}

/** Every transaction, newest first. */
export async function* transactions(id) {
    let cursor = null;
    do {
        const query = new URLSearchParams({ limit: "100", ...(cursor ? { cursor } : {}) });
        const page = await call(`${customerPath(id)}/transactions?${query}`);
        yield* page.data;
        cursor = page.nextCursor;
    } while (cursor);
}
```

Using it:

```js
// example.mjs
import { getCustomer, lookup, transactions } from "./loyalty.mjs";

const { customerId, enrolled } = await lookup(process.argv[2]);
if (!enrolled) {
    console.log("Not in the loyalty program yet");
} else {
    const customer = await getCustomer(customerId);
    console.log(`${customer.firstName ?? "Member"} has ${customer.points.balance} points`);

    // null means unknown right now. Don't treat it as "not a member".
    if (customer.membership === null) console.log("Membership: temporarily unavailable");
    else console.log(`Membership: ${customer.membership.tier ?? "none"}, ${customer.membership.plan ?? "no plan"}`);

    for await (const row of transactions(customerId)) {
        console.log(row.createdAt, row.points, row.activity);
    }
}
```

## Common tasks

| You want to show | Call | Read |
| --- | --- | --- |
| Points balance | `GET /customers/{id}` | `points.balance` |
| Whether they are a paying member | `GET /customers/{id}` | `membership.active`, when `membership` isn't `null` |
| Vouchers they can use now | `GET /customers/{id}/rewards` | `vouchers` with status `ACTIVE` |
| A physical prize's progress | `GET /customers/{id}/rewards` | `prizeClaims[].status` and `trackingInfo` |
| Friends they referred | `GET /customers/{id}/referrals` | `summary` and `referrals` |
| "Your points expire on…" after cancelling | `GET /customers/{id}/subscription-events` | `pointsReset.scheduledFor` when the status is `SCHEDULED` |
| Top members | `GET /leaderboard?by=lifetime&limit=10` | `data` |
| How to earn points | `GET /catalogue` | `earningRules` |
| Only new points activity | `GET /customers/{id}/transactions?since=…` | `data` |

## Rules that prevent bugs

- **Accept values you don't know.** New transaction types and new fields can appear in v1 at any time.
- **Use `balanceAfter`; don't add up `points`.** A negative adjustment stops at 0, so the sum can differ from the balance.
- **`null` means unknown or not applicable.** `ordersCount: null` isn't 0, and `membership: null` isn't "not a member".
- **A balance can be negative,** after a refund of points already spent.
- **Treat cursors as opaque.** Send `nextCursor` back unchanged.
- **Data can be slightly old:** membership up to 60 seconds, leaderboard and catalogue up to 5 minutes. Everything else is live.
- **An empty subscription-events list isn't proof** that a customer never cancelled. Only cancellations reported by Appstle are recorded.
- **Decide whose names to show** before you publish a leaderboard. Show a friend's name only to the person who referred them.

## When something fails

| Status | What to do |
| --- | --- |
| 400 | Fix the request. The message names the field. |
| 401 | Check the key and that it matches the environment |
| 403 | Ask for the scope named in the message |
| 404 | Customer endpoints: no loyalty record. Lookup: no such customer in Shopify. |
| 429 | Wait for `Retry-After` seconds. Limits are 600 calls a minute, and 30 a minute for lookup. |
| 500 | Report it with the request ID |
| 503 | Retry after a few seconds |

Every response has an `X-Request-Id` header. You can send your own to trace a call across both systems. Include it when you report a problem, and never include your key.

## Replacing a key

Ask for a second key, switch your app to it, then ask for the old one to be revoked. Both work in the meantime. If a key leaks, ask for it to be revoked at once; it stops working immediately.
