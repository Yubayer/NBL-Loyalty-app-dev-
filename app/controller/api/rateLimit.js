/**
 * @file controller/api/rateLimit.js
 * @description Per-client request limits, on the app's existing in-memory
 * limiter. Correct for one running instance; see utils/rateLimiter.server.js
 * for what to change if the app is scaled out.
 */
import { checkRateLimit } from "../../utils/rateLimiter.server.js";
import { ApiError } from "./apiResponse.js";

const WINDOW_MS = 60 * 1000;
export const RATE_LIMITS = { default: 600, lookup: 30 };

export const enforceRateLimit = (clientId, group = "default") => {
    const { allowed, retryAfterSeconds } = checkRateLimit(`api-v1:${group}:${clientId}`, {
        max: RATE_LIMITS[group],
        windowMs: WINDOW_MS,
    });
    if (!allowed) {
        throw new ApiError("RATE_LIMITED", `Too many requests. Try again in ${retryAfterSeconds} seconds.`, {
            "Retry-After": String(retryAfterSeconds),
        });
    }
};
