import { createApiHandler } from "app/controller/api/handleApiRequest";
import { SCOPES } from "app/controller/api/apiKeys";
import { lookupCustomer } from "app/controller/api/lookupCustomer";

const handler = createApiHandler({
    endpoint: "/api/v1/customers/lookup",
    scope: SCOPES.CUSTOMERS_LOOKUP,
    method: "POST",
    limitGroup: "lookup",
    run: lookupCustomer,
});

export const loader = handler;
export const action = handler;
