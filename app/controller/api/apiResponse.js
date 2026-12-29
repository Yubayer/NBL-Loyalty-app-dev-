/**
 * @file controller/api/apiResponse.js
 * @description The one JSON and error shape every /api/v1 response uses.
 */
import { randomBytes } from "node:crypto";

const STATUS_BY_CODE = {
    INVALID_REQUEST: 400,
    UNAUTHORIZED: 401,
    FORBIDDEN: 403,
    CUSTOMER_NOT_FOUND: 404,
    METHOD_NOT_ALLOWED: 405,
    RATE_LIMITED: 429,
    INTERNAL_ERROR: 500,
    UNAVAILABLE: 503,
};

/** An error whose code and message are safe to show to the calling app. */
export class ApiError extends Error {
    constructor(code, message, headers = {}) {
        super(message);
        this.name = "ApiError";
        this.code = code;
        this.status = STATUS_BY_CODE[code];
        this.headers = headers;
    }
}

/** The caller's X-Request-Id when it is safe to log, otherwise a new one. */
export const requestIdFor = (request) => {
    const sent = request.headers.get("X-Request-Id");
    return sent && /^[\w.-]{1,64}$/.test(sent) ? sent : `req_${randomBytes(8).toString("hex")}`;
};

export const json = (body, { requestId, status = 200, headers = {} }) =>
    Response.json(body, {
        status,
        // Personal data: never cached between this app and the caller.
        headers: { "Cache-Control": "no-store", ...headers, "X-Request-Id": requestId },
    });

export const apiError = (error, requestId) =>
    json(
        { error: { code: error.code, message: error.message, requestId } },
        { requestId, status: error.status, headers: error.headers }
    );

// Prisma: can't reach / timed out / connection closed / pool timeout.
const DB_UNAVAILABLE = new Set(["P1001", "P1002", "P1008", "P1017", "P2024"]);

/** Turns any thrown value into an ApiError that reveals nothing internal. */
export const toApiError = (error) => {
    if (error instanceof ApiError) return error;
    if (error?.name === "PrismaClientInitializationError" || DB_UNAVAILABLE.has(error?.code)) {
        return new ApiError("UNAVAILABLE", "The service is temporarily unavailable. Try again shortly.");
    }
    return new ApiError("INTERNAL_ERROR", "Something went wrong.");
};
