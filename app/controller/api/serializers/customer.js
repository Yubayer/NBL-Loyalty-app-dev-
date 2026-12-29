import { isoTime } from "./shared.js";

export const serializeCustomer = (customer, membership, now = new Date()) => ({
    customerId: customer.shopifyId,
    status: customer.isBlocked ? "BLOCKED" : customer.activeStatus,
    firstName: customer.firstName,
    lastName: customer.lastName,
    email: customer.email,
    enrolledAt: isoTime(customer.enrolledAt),
    points: { balance: customer.points, lifetime: customer.lifetimePoints },
    membership,
    referralCode: customer.referralCode,
    ordersCount: customer.orders,
    asOf: isoTime(now),
});
