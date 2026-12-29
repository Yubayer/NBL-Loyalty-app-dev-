/** Client-safe constants for the API Access page. */

/** What each scope means, in plain words. Values match controller/api/apiKeys.js. */
export const PERMISSIONS = [
    { scope: "customers:read", label: "Customer data", details: "Profile, email, points, membership, vouchers, referrals and cancellations of any customer" },
    { scope: "customers:lookup", label: "Find by email", details: "Find a customer's Shopify ID from their email address" },
    { scope: "leaderboard:read", label: "Leaderboard", details: "Ranking of customers by points, with first name and last initial" },
    { scope: "catalogue:read", label: "Catalogue", details: "Earning rules, vouchers and prizes. No customer data." },
];

export const permissionLabel = (scope) => PERMISSIONS.find((p) => p.scope === scope)?.label ?? scope;

export const ENDPOINTS = [
    { method: "POST", path: "/api/v1/customers/lookup", what: "Find a customer by email", scope: "customers:lookup" },
    { method: "GET", path: "/api/v1/customers/{customerId}", what: "Profile, points and membership", scope: "customers:read" },
    { method: "GET", path: "/api/v1/customers/{customerId}/transactions", what: "Points history", scope: "customers:read" },
    { method: "GET", path: "/api/v1/customers/{customerId}/rewards", what: "Vouchers and prize claims", scope: "customers:read" },
    { method: "GET", path: "/api/v1/customers/{customerId}/referrals", what: "Referral code and progress", scope: "customers:read" },
    { method: "GET", path: "/api/v1/customers/{customerId}/subscription-events", what: "Cancellations and points resets", scope: "customers:read" },
    { method: "GET", path: "/api/v1/leaderboard", what: "Ranking by points", scope: "leaderboard:read" },
    { method: "GET", path: "/api/v1/catalogue", what: "Earning rules, vouchers and prizes", scope: "catalogue:read" },
];

/** Fixed format and time zone, so server and browser render the same text. */
export const formatTime = (value) =>
    value
        ? `${new Date(value).toLocaleString("en-GB", { day: "numeric", month: "short", year: "numeric", hour: "2-digit", minute: "2-digit", timeZone: "UTC" })} UTC`
        : "Never";
