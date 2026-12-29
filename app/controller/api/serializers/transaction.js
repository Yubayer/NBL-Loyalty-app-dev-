import { isoTime } from "./shared.js";

// orderId is the only thing taken from metadata, which can hold admin notes.
const orderGid = (metadata) => {
    const value = String(metadata?.orderId ?? "");
    if (/^gid:\/\/shopify\/Order\/\d+$/.test(value)) return value;
    return /^\d+$/.test(value) ? `gid://shopify/Order/${value}` : null;
};

export const serializeTransaction = (row) => ({
    id: String(row.id),
    type: row.type,
    points: row.points,
    balanceAfter: row.balanceAfter,
    activity: row.activity,
    status: row.status,
    event: row.event?.type ?? null,
    orderId: orderGid(row.metadata),
    rewardId: row.rewardId === null ? null : String(row.rewardId),
    createdAt: isoTime(row.createdAt),
});
