import { isoTime } from "./shared.js";

/**
 * The order matters. A waiting reset is stored with skipReason
 * WAITING_PERIOD_END, so "skipReason set" alone does not mean skipped. An event
 * with neither flag is still being processed.
 */
export const resetStatus = ({ restoredAmount, resetApplied, skipReason }) => {
    if (restoredAmount > 0) return "RESTORED";
    if (resetApplied) return "APPLIED";
    return skipReason && skipReason !== "WAITING_PERIOD_END" ? "SKIPPED" : "SCHEDULED";
};

/** @param {Object} event - `resetDueAt` already falls back to the job's date. */
export const serializeSubscriptionEvent = (event) => {
    const status = resetStatus(event);
    const wasReset = status === "APPLIED" || status === "RESTORED";
    return {
        id: String(event.id),
        contractId: event.subscriptionContractId,
        cancellationRequestedAt: isoTime(event.cancelledAt),
        paidThroughAt: isoTime(event.paidThroughAt),
        pointsReset: {
            status,
            scheduledFor: status === "SKIPPED" ? null : isoTime(event.resetDueAt),
            appliedAt: wasReset ? isoTime(event.transaction?.createdAt) : null,
            pointsRemoved: wasReset && event.transaction ? Math.max(0, -event.transaction.points) : null,
            pointsRestored: event.restoredAmount,
        },
    };
};
