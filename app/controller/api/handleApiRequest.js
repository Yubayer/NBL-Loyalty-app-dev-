/**
 * @file controller/api/handleApiRequest.js
 * @description The steps every /api/v1 endpoint shares, in order: request ID,
 * method, key, scope, rate limit, the endpoint itself, error shape, log line.
 */
import { logger } from "../../utils/logger.js";
import { ApiError, apiError, json, requestIdFor, toApiError } from "./apiResponse.js";
import { authenticateApiClient, requireScope } from "./authenticateApiClient.js";
import { enforceRateLimit } from "./rateLimit.js";

const MODULE = "api/v1";

/**
 * @param {Object} options
 * @param {string} options.endpoint - Route template, used in logs.
 * @param {string} options.scope
 * @param {"GET"|"POST"} [options.method]
 * @param {"default"|"lookup"} [options.limitGroup]
 * @param {(context: { client: Object, request: Request, params: Object, query: URLSearchParams, log: Object }) => Promise<Object>} options.run
 *   Returns the response body. Fields added to `log` appear on the log line:
 *   put the customer GID there, never an email address.
 * @returns A function usable as both the route's `loader` and its `action`, so
 *   a wrong method gets the API's own 405 instead of React Router's.
 */
export const createApiHandler = ({ endpoint, scope, method = "GET", limitGroup = "default", run }) =>
    async ({ request, params }) => {
        const startedAt = Date.now();
        const requestId = requestIdFor(request);
        const log = {};
        let client = null;
        let response;
        let failure = null;

        try {
            if (request.method !== method && !(method === "GET" && request.method === "HEAD")) {
                throw new ApiError("METHOD_NOT_ALLOWED", `Use ${method} for this endpoint.`, { Allow: method });
            }
            client = await authenticateApiClient(request);
            requireScope(client, scope);
            enforceRateLimit(client.id, limitGroup);

            const query = new URL(request.url).searchParams;
            response = json(await run({ client, request, params, query, log }), { requestId });
        } catch (error) {
            failure = toApiError(error);
            // The real cause is for our logs only. Prisma's messages can quote
            // query values, so only its name and code are kept.
            if (!(error instanceof ApiError)) log.cause = [error?.name, error?.code].filter(Boolean).join(" ") || "unknown";
            response = apiError(failure, requestId);
        }

        const level = response.status >= 500 ? "error" : response.status >= 400 ? "warn" : "info";
        logger[level](MODULE, `${request.method} ${endpoint} ${response.status}`, {
            requestId, client: client?.name ?? null, shop: client?.shop ?? null,
            status: response.status, code: failure?.code, durationMs: Date.now() - startedAt, ...log,
        });
        return response;
    };
