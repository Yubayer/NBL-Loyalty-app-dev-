/**
 * @file scripts/test/apiSerializers.test.js
 * @description Unit tests for the /api/v1 mappings: membership tags, referral
 * and reset statuses, and which fields leave the app.
 */

import { membershipFromTags } from "../../app/controller/api/membershipFromTags.js";
import { serializeEarningRule, serializeVoucherRule } from "../../app/controller/api/serializers/catalogue.js";
import { publicReferralStatus } from "../../app/controller/api/serializers/referrals.js";
import { serializeVoucher } from "../../app/controller/api/serializers/rewards.js";
import { isoTime, shortName } from "../../app/controller/api/serializers/shared.js";
import { resetStatus } from "../../app/controller/api/serializers/subscriptionEvent.js";
import { serializeTransaction } from "../../app/controller/api/serializers/transaction.js";
import { suite, check, checkEqual } from "./lib/assert.js";

export async function run() {
    await suite("API membership tags", async () => {
        const map = (...tags) => { const m = membershipFromTags(tags); return [m.active, m.tier, m.plan]; };
        await checkEqual("tier one, monthly", map("member:tier_one", "monthly_sub"), [true, "tier_one", "monthly"]);
        await checkEqual("tier two, yearly", map("VIP", "member:tier_two", "yearly_sub"), [true, "tier_two", "yearly"]);
        await checkEqual("member:none", map("member:none"), [false, null, null]);
        await checkEqual("no tags", map(), [false, null, null]);
        await checkEqual("a tier without a plan", map("member:tier_one"), [true, "tier_one", null]);
        await checkEqual("tags are not case-sensitive", map("Member:Tier_One", "Monthly_Sub"), [true, "tier_one", "monthly"]);
        await checkEqual("similar tags don't count", map("member:tier_one_old", "not_monthly_sub"), [false, null, null]);
    });

    await suite("API referral status", async () => {
        const expected = {
            PENDING: "PENDING", PENDING_APPROVAL: "PENDING", HELD: "PENDING", ACTIVATING: "PENDING", APPROVING: "PENDING",
            ACTIVE: "ACTIVE", AWAITING_FULL_PRICE: "AWAITING_FULL_PRICE", RELEASING: "AWAITING_FULL_PRICE",
            USED: "COMPLETED", REJECTED: "REJECTED", EXPIRED: "EXPIRED",
        };
        for (const [stored, shown] of Object.entries(expected)) await checkEqual(`${stored} is shown as ${shown}`, publicReferralStatus(stored), shown);
        await checkEqual("an unknown status is never leaked", [publicReferralStatus("FRAUD_CHECK"), publicReferralStatus(null), publicReferralStatus("constructor")], ["PENDING", "PENDING", "PENDING"]);
    });

    await suite("API reset status", async () => {
        const status = (e) => resetStatus({ restoredAmount: 0, resetApplied: false, skipReason: null, ...e });
        await checkEqual("waiting for the paid period to end", status({ skipReason: "WAITING_PERIOD_END" }), "SCHEDULED");
        await checkEqual("still being processed", status({}), "SCHEDULED");
        await checkEqual("applied", status({ resetApplied: true }), "APPLIED");
        await checkEqual("applied by hand after being skipped", status({ resetApplied: true, skipReason: "FEATURE_DISABLED" }), "APPLIED");
        await checkEqual("restored", status({ resetApplied: true, restoredAmount: 5 }), "RESTORED");
        for (const skipReason of ["RESUBSCRIBED", "ALREADY_ZERO", "NEGATIVE_BALANCE", "FEATURE_DISABLED"]) await checkEqual(`${skipReason}`, status({ skipReason }), "SKIPPED");
    });

    await suite("API serializers", async () => {
        await checkEqual("times have no milliseconds", [isoTime(new Date("2026-12-20T09:15:00.123Z")), isoTime(null)], ["2026-12-20T09:15:00Z", null]);
        await checkEqual("names are first name and last initial",
            [shortName({ firstName: "Sam", lastName: "Lee" }), shortName({ firstName: " Jo ", lastName: null }), shortName({ firstName: null, lastName: "Lee" }), shortName({ firstName: "a@b.co" }), shortName()],
            ["Sam L.", "Jo", null, null, null]);

        const row = { id: 1, type: "EARN", points: 5, balanceAfter: 5, activity: "x", status: "COMPLETED", rewardId: null, reason: "admin note", createdAt: new Date(0), event: { type: "ORDER" }, metadata: { orderId: "gid://shopify/Order/9", note: "private" } };
        const shown = serializeTransaction(row);
        await check("reason and metadata are never returned", () => !/admin note|private/.test(JSON.stringify(shown)));
        await checkEqual("orderId comes from metadata, as a GID", [shown.orderId, serializeTransaction({ ...row, metadata: { orderId: 9 } }).orderId, serializeTransaction({ ...row, metadata: { orderId: "expired" } }).orderId, serializeTransaction({ ...row, metadata: null }).orderId],
            ["gid://shopify/Order/9", "gid://shopify/Order/9", null, null]);

        const voucher = (v) => serializeVoucher({ id: 1, status: "ACTIVE", discountUsed: false, ...v }).status;
        await checkEqual("voucher status", [voucher({}), voucher({ status: "USED" }), voucher({ discountUsed: true }), voucher({ status: "CANCELLED" })], ["ACTIVE", "USED", "USED", "CANCELLED"]);
    });

    await suite("API catalogue", async () => {
        const rule = (type, conditions) => serializeEarningRule({ name: null, description: null, pointsType: "FIXED", pointsValue: 0, event: { type, name: `${type} event`, description: "d" }, conditions });
        const order = rule("ORDER", { order: { type: "incremental", rate: { amount: 10, points: 1 }, intervals: [], groups: [] } });
        await checkEqual("the order rate comes from the rule's conditions, not the unused columns", order,
            { event: "ORDER", name: "ORDER event", pointsType: "PER_AMOUNT", pointsValue: 1, perAmount: 10, hasOverrides: false, description: "d" });
        const fixed = rule("ORDER", { order: { type: "fixed", fixedPoints: 100, groups: [{}] } });
        await checkEqual("fixed order points, with group overrides", [fixed.pointsType, fixed.pointsValue, fixed.hasOverrides], ["FIXED", 100, true]);
        const referral = rule("REFERRAL", { referral: { referrer: { points: 100 }, referred: { points: 50 } } });
        await checkEqual("referral points for both sides", [referral.pointsValue, referral.referredPoints], [100, 50]);
        const review = rule("REVIEW", { review: { text: { points: 10 }, image: { points: 20 }, video: { isActive: false, points: 30 } } });
        await checkEqual("review points by type; no single value when they differ", [review.pointsValue, review.reviewPoints], [null, { text: 10, photo: 20, video: null }]);
        await check("a rule with no conditions doesn't fail", () => ["ORDER", "REFERRAL", "REVIEW", "OTHER"].every((t) => rule(t, null)));

        const title = (v, currency) => serializeVoucherRule({ id: 1, title: "Voucher {{currency_value}}", rewardValue: 20, ...v }, currency).title;
        await checkEqual("the voucher title placeholder is filled in", [title({ discountType: "fixed" }, "AUD"), title({ discountType: "percentage" }, "AUD"), title({ discountType: "fixed" }, null)], ["Voucher A$20", "Voucher 20%", "Voucher 20"]);
    });
}
