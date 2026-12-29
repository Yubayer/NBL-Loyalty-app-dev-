import { createApiHandler } from "app/controller/api/handleApiRequest";
import { SCOPES } from "app/controller/api/apiKeys";
import { getCatalogue } from "app/controller/api/catalogue";

const handler = createApiHandler({
    endpoint: "/api/v1/catalogue",
    scope: SCOPES.CATALOGUE_READ,
    run: getCatalogue,
});

export const loader = handler;
export const action = handler;
