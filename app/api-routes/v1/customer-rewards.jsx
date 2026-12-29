import { createApiHandler } from "app/controller/api/handleApiRequest";
import { SCOPES } from "app/controller/api/apiKeys";
import { getRewards } from "app/controller/api/customerData";

const handler = createApiHandler({
    endpoint: "/api/v1/customers/{customerId}/rewards",
    scope: SCOPES.CUSTOMERS_READ,
    run: getRewards,
});

export const loader = handler;
export const action = handler;
