import { shortName } from "./shared.js";

export const serializeLeaderboardRow = (customer, index, field) => ({
    rank: index + 1,
    customerId: customer.shopifyId,
    displayName: shortName(customer),
    points: customer[field],
});
