/**
 * @file controller/api/lookupCustomer.js
 * @description Email to Shopify customer ID. Asks Shopify, not our database:
 * the app has no customers/update webhook, so stored emails can be out of date.
 */
import prisma from "../../db.server.js";
import { dbRetry } from "../../utils/retry/dbRetry.js";
import { ApiError } from "./apiResponse.js";
import { queryShopify } from "./shopifyAdmin.js";
import { parseEmailBody } from "./validate.js";

const MODULE = "controller/api/lookupCustomer.js";

export const lookupCustomer = async ({ client, request, log }) => {
    const email = await parseEmailBody(request);

    let customerId;
    try {
        const data = await queryShopify(
            client.shop,
            `#graphql
            query ApiCustomerByEmail($email: String!) {
                customerByIdentifier(identifier: { emailAddress: $email }) {
                    id
                }
            }`,
            { email }
        );
        customerId = data.customerByIdentifier?.id;
    } catch {
        // queryShopify's retry layer has already logged the failure
        throw new ApiError("UNAVAILABLE", "Shopify is temporarily unavailable. Try again shortly.");
    }
    if (!customerId) throw new ApiError("CUSTOMER_NOT_FOUND", "No customer with this email address.");

    log.customerGid = customerId;
    const enrolled = await dbRetry(
        () => prisma.customer.findFirst({ where: { shopifyId: customerId, sessionId: client.sessionId }, select: { id: true } }),
        { module: MODULE, shop: client.shop }
    );
    return { customerId, enrolled: Boolean(enrolled) };
};
