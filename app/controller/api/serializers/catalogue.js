import { currencySymbol } from "../../../utils/currency.js";
import { isoTime } from "./shared.js";

const number = (value) => (Number.isFinite(Number(value)) ? Number(value) : 0);

/**
 * PointsRule.pointsType and pointsValue are never written by the admin pages
 * (always "FIXED" and 0); the real values live in `conditions`. These read
 * them from there, using the same defaults as the rule forms.
 */
const earningValue = {
    ORDER: ({ order = {} }) => {
        // The rate can differ by billing interval or product group.
        const hasOverrides = Boolean(order.intervals?.length || order.groups?.length);
        return order.type === "fixed"
            ? { pointsType: "FIXED", pointsValue: number(order.fixedPoints), hasOverrides }
            : { pointsType: "PER_AMOUNT", pointsValue: number(order.rate?.points), perAmount: number(order.rate?.amount), hasOverrides };
    },
    REFERRAL: ({ referral = {} }) => ({
        pointsType: "FIXED",
        pointsValue: number(referral.referrer?.points),
        referredPoints: number(referral.referred?.points),
    }),
    REVIEW: ({ review = {} }) => {
        const points = (kind) => (review[kind]?.isActive === false ? null : number(review[kind]?.points));
        const reviewPoints = { text: points("text"), photo: points("image"), video: points("video") };
        const amounts = [...new Set(Object.values(reviewPoints).filter((value) => value !== null))];
        return { pointsType: "FIXED", pointsValue: amounts.length === 1 ? amounts[0] : null, reviewPoints };
    },
};

export const serializeEarningRule = (rule) => ({
    event: rule.event.type,
    name: rule.name || rule.event.name,
    ...(earningValue[rule.event.type]?.(rule.conditions ?? {}) ?? { pointsType: rule.pointsType, pointsValue: rule.pointsValue }),
    description: rule.description || rule.event.description,
});

/** Titles are stored with a {{currency_value}} placeholder; fill it in. */
const voucherTitle = ({ title, discountType, rewardValue }, currencyCode) =>
    title.replace(
        /\{\{currency_value\}\}/gi,
        () => (discountType === "percentage" ? `${rewardValue}%` : `${currencySymbol(currencyCode)}${rewardValue}`)
    );

export const serializeVoucherRule = (rule, currencyCode) => ({
    id: String(rule.id),
    title: voucherTitle(rule, currencyCode),
    pointsCost: rule.pointsCost,
    discountType: rule.discountType,
    rewardValue: rule.rewardValue,
    minOrderAmount: rule.minOrderAmount,
    startDate: isoTime(rule.startDate),
    endDate: isoTime(rule.endDate),
});

export const serializePrize = (prize) => ({
    id: String(prize.id),
    title: prize.title,
    description: prize.description,
    imageUrl: prize.imageUrl,
    pointsCost: prize.pointsCost,
});
