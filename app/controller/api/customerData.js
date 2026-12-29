/**
 * @file controller/api/customerData.js
 * @description Reads behind the five /api/v1/customers/{customerId} endpoints.
 * Read-only. Every query is limited to the client's own shop.
 */
import prisma from "../../db.server.js";
import { dbRetry } from "../../utils/retry/dbRetry.js";
import { ApiError } from "./apiResponse.js";
import { decodeCursor, encodeCursor } from "./cursor.js";
import { getMembership } from "./membership.js";
import { serializeCustomer } from "./serializers/customer.js";
import { serializeReferrals } from "./serializers/referrals.js";
import { serializePrizeClaim, serializeVoucher } from "./serializers/rewards.js";
import { serializeSubscriptionEvent } from "./serializers/subscriptionEvent.js";
import { serializeTransaction } from "./serializers/transaction.js";
import { parseCustomerId, parseLimit, parseSince } from "./validate.js";

const MODULE = "controller/api/customerData.js";
const MAX_ROWS = 100;

/** Finds the customer in the client's shop, or throws CUSTOMER_NOT_FOUND. */
const requireCustomer = async ({ client, params, log }, select = {}) => {
    const shopifyId = parseCustomerId(params.customerId);
    log.customerGid = shopifyId;
    const customer = await dbRetry(
        () => prisma.customer.findFirst({
            where: { shopifyId, sessionId: client.sessionId },
            select: { id: true, shopifyId: true, ...select },
        }),
        { module: MODULE, shop: client.shop }
    );
    if (!customer) throw new ApiError("CUSTOMER_NOT_FOUND", "No loyalty record for this customer.");
    return customer;
};

export const getCustomer = async (context) => {
    const customer = await requireCustomer(context, {
        firstName: true, lastName: true, email: true, points: true, lifetimePoints: true, orders: true,
        referralCode: true, isBlocked: true, activeStatus: true, enrolledAt: true,
    });
    return serializeCustomer(customer, await getMembership(context.client.shop, customer.shopifyId));
};

export const getTransactions = async (context) => {
    const limit = parseLimit(context.query.get("limit"), { fallback: 25, max: 100 });
    const beforeId = decodeCursor(context.query.get("cursor"));
    const since = parseSince(context.query.get("since"));
    const customer = await requireCustomer(context);

    const rows = await dbRetry(
        () => prisma.transaction.findMany({
            where: {
                customerId: customer.id,
                ...(beforeId ? { id: { lt: beforeId } } : {}),
                ...(since ? { createdAt: { gte: since } } : {}),
            },
            orderBy: { id: "desc" },
            take: limit + 1, // one extra row tells us whether there is another page
            select: {
                id: true, type: true, points: true, balanceAfter: true, activity: true, status: true,
                rewardId: true, metadata: true, createdAt: true, event: { select: { type: true } },
            },
        }),
        { module: MODULE, shop: context.client.shop }
    );
    const page = rows.slice(0, limit);
    return {
        data: page.map(serializeTransaction),
        nextCursor: rows.length > limit ? encodeCursor(page.at(-1).id) : null,
    };
};

export const getRewards = async (context) => {
    const customer = await requireCustomer(context);
    const [rewards, claims] = await dbRetry(
        () => Promise.all([
            // Only rows with a code are vouchers; the rest are review and renewal records.
            prisma.reward.findMany({
                where: { customerId: customer.id, code: { not: null }, NOT: { code: "" } },
                orderBy: { id: "desc" },
                take: MAX_ROWS,
                select: {
                    id: true, title: true, code: true, pointsCost: true, status: true, discountUsed: true,
                    createdAt: true, usedAt: true, expiresAt: true,
                },
            }),
            prisma.physicalPrizeClaim.findMany({
                where: { customerId: customer.id },
                orderBy: { id: "desc" },
                take: MAX_ROWS,
                select: {
                    id: true, pointsCost: true, status: true, createdAt: true, fulfilledAt: true, completedAt: true,
                    trackingInfo: true, prize: { select: { title: true, imageUrl: true } },
                },
            }),
        ]),
        { module: MODULE, shop: context.client.shop }
    );
    return { vouchers: rewards.map(serializeVoucher), prizeClaims: claims.map(serializePrizeClaim) };
};

export const getReferrals = async (context) => {
    const customer = await requireCustomer(context, {
        referralCode: true,
        referralsUsed: { select: { status: true, discountCode: true } },
    });
    const [sent, earned] = await dbRetry(
        () => Promise.all([
            prisma.referral.findMany({
                where: { referrerId: customer.id },
                orderBy: { id: "desc" },
                select: {
                    id: true, status: true, rewardGiven: true, createdAt: true,
                    referred: { select: { firstName: true, lastName: true } },
                },
            }),
            // Only referrals this customer sent: they may also have earned a
            // bonus on the referral that brought them in.
            prisma.transaction.aggregate({
                where: { customerId: customer.id, type: "EARN", referral: { referrerId: customer.id } },
                _sum: { points: true },
            }),
        ]),
        { module: MODULE, shop: context.client.shop }
    );
    return serializeReferrals({
        referralCode: customer.referralCode,
        sent,
        pointsEarned: earned._sum.points ?? 0,
        received: customer.referralsUsed,
    });
};

export const getSubscriptionEvents = async (context) => {
    const customer = await requireCustomer(context);
    const events = await dbRetry(
        () => prisma.subscriptionCancelEvent.findMany({
            // By Shopify ID, not customerId: that is null on a cancellation
            // that arrived before the customer joined the program.
            where: { sessionId: context.client.sessionId, customerShopifyId: customer.shopifyId },
            orderBy: { id: "desc" },
            take: MAX_ROWS,
            select: {
                id: true, subscriptionContractId: true, cancelledAt: true, paidThroughAt: true, resetDueAt: true,
                resetApplied: true, skipReason: true, restoredAmount: true, svixId: true,
                transaction: { select: { points: true, createdAt: true } },
            },
        }),
        { module: MODULE, shop: context.client.shop }
    );

    // Resets that were already waiting when resetDueAt was added have the date
    // only on their delayed job (see subscriptionCancelledJob.js).
    const jobKey = (event) => `SUBSCRIPTION_RESET_DUE:${event.svixId}`;
    const undated = events.filter((e) => !e.resetDueAt && !e.resetApplied && e.skipReason === "WAITING_PERIOD_END");
    const jobs = undated.length
        ? await dbRetry(
            () => prisma.job.findMany({
                where: { idempotencyKey: { in: undated.map(jobKey) } },
                select: { idempotencyKey: true, runAt: true },
            }),
            { module: MODULE, shop: context.client.shop }
        )
        : [];
    const dueByKey = new Map(jobs.map((job) => [job.idempotencyKey, job.runAt]));

    return {
        data: events.map((event) =>
            serializeSubscriptionEvent({ ...event, resetDueAt: event.resetDueAt ?? dueByKey.get(jobKey(event)) ?? null })
        ),
    };
};
