import { isoTime } from "./shared.js";

const voucherStatus = ({ status, discountUsed }) => {
    if (discountUsed || status === "USED") return "USED";
    return status === "CANCELLED" ? "CANCELLED" : "ACTIVE";
};

export const serializeVoucher = (reward) => ({
    id: String(reward.id),
    title: reward.title,
    code: reward.code,
    pointsCost: reward.pointsCost, // null for a referral discount, which costs no points
    status: voucherStatus(reward),
    createdAt: isoTime(reward.createdAt),
    usedAt: isoTime(reward.usedAt),
    expiresAt: isoTime(reward.expiresAt),
});

export const serializePrizeClaim = (claim) => ({
    id: String(claim.id),
    title: claim.prize.title,
    imageUrl: claim.prize.imageUrl,
    pointsCost: claim.pointsCost,
    status: claim.status,
    createdAt: isoTime(claim.createdAt),
    fulfilledAt: isoTime(claim.fulfilledAt),
    completedAt: isoTime(claim.completedAt),
    trackingInfo: claim.trackingInfo,
});
