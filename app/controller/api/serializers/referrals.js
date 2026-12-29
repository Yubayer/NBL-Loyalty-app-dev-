import { isoTime, shortName } from "./shared.js";

// Fraud checks and merchant approval must not be visible: all are PENDING.
const PUBLIC_STATUS = {
    PENDING: "PENDING",
    PENDING_APPROVAL: "PENDING",
    HELD: "PENDING",
    ACTIVATING: "PENDING",
    APPROVING: "PENDING",
    ACTIVE: "ACTIVE",
    AWAITING_FULL_PRICE: "AWAITING_FULL_PRICE",
    RELEASING: "AWAITING_FULL_PRICE",
    USED: "COMPLETED",
    REJECTED: "REJECTED",
    EXPIRED: "EXPIRED",
};

/** An unknown stored status is shown as PENDING rather than leaked. */
export const publicReferralStatus = (stored) =>
    Object.hasOwn(PUBLIC_STATUS, stored ?? "") ? PUBLIC_STATUS[stored] : "PENDING";

export const serializeReferrals = ({ referralCode, sent, pointsEarned, received }) => {
    const referrals = sent.map((referral) => ({
        id: String(referral.id),
        friendName: shortName(referral.referred),
        status: publicReferralStatus(referral.status),
        rewardGiven: referral.rewardGiven,
        createdAt: isoTime(referral.createdAt),
    }));
    return {
        referralCode,
        summary: {
            sent: referrals.length,
            completed: referrals.filter((r) => r.status === "COMPLETED").length,
            pointsEarned,
        },
        referrals,
        referredBy: received
            ? { status: publicReferralStatus(received.status), discountCode: received.discountCode }
            : null,
    };
};
