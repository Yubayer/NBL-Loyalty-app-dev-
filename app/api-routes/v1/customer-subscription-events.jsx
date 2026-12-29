import { createApiHandler } from "app/controller/api/handleApiRequest";
import { SCOPES } from "app/controller/api/apiKeys";
import { getSubscriptionEvents } from "app/controller/api/customerData";

const handler = createApiHandler({
    endpoint: "/api/v1/customers/{customerId}/subscription-events",
    scope: SCOPES.CUSTOMERS_READ,
    run: getSubscriptionEvents,
});

export const loader = handler;
export const action = handler;
