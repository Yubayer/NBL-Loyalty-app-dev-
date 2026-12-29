import { createApiHandler } from "app/controller/api/handleApiRequest";
import { SCOPES } from "app/controller/api/apiKeys";
import { getTransactions } from "app/controller/api/customerData";

const handler = createApiHandler({
    endpoint: "/api/v1/customers/{customerId}/transactions",
    scope: SCOPES.CUSTOMERS_READ,
    run: getTransactions,
});

export const loader = handler;
export const action = handler;
