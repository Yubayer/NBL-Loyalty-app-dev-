import { createApiHandler } from "app/controller/api/handleApiRequest";
import { SCOPES } from "app/controller/api/apiKeys";
import { getReferrals } from "app/controller/api/customerData";

const handler = createApiHandler({
    endpoint: "/api/v1/customers/{customerId}/referrals",
    scope: SCOPES.CUSTOMERS_READ,
    run: getReferrals,
});

export const loader = handler;
export const action = handler;
