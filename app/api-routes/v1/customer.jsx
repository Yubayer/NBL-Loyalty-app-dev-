import { createApiHandler } from "app/controller/api/handleApiRequest";
import { SCOPES } from "app/controller/api/apiKeys";
import { getCustomer } from "app/controller/api/customerData";

const handler = createApiHandler({
    endpoint: "/api/v1/customers/{customerId}",
    scope: SCOPES.CUSTOMERS_READ,
    run: getCustomer,
});

export const loader = handler;
export const action = handler;
