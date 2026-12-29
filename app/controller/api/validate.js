/**
 * @file controller/api/validate.js
 * @description Plain validation for /api/v1 input. Every failure names the
 * field and throws INVALID_REQUEST.
 */
import { normalizeCustomerGid } from "../customers/normalizeCustomerGid.js";
import { ApiError } from "./apiResponse.js";

const MAX_BODY_CHARS = 10_000;
const ISO_DATE = /^\d{4}-\d{2}-\d{2}(T\d{2}:\d{2}(:\d{2}(\.\d+)?)?(Z|[+-]\d{2}:\d{2}))?$/;

const invalid = (message) => new ApiError("INVALID_REQUEST", message);

/** Accepts a numeric ID or a full GID; always returns the GID. */
export const parseCustomerId = (value) => {
    if (!/^(gid:\/\/shopify\/Customer\/)?\d{1,20}$/.test(value ?? "")) {
        throw invalid("customerId must be a Shopify customer ID or GID.");
    }
    return normalizeCustomerGid(value);
};

export const parseLimit = (value, { fallback, max }) => {
    if (value === null) return fallback;
    const limit = /^\d{1,4}$/.test(value) ? Number(value) : 0;
    if (limit < 1 || limit > max) throw invalid(`limit must be a whole number from 1 to ${max}.`);
    return limit;
};

export const parseSince = (value) => {
    if (value === null) return null;
    const date = ISO_DATE.test(value) ? new Date(value) : null;
    if (!date || Number.isNaN(date.getTime())) {
        throw invalid("since must be an ISO 8601 time, for example 2026-12-01T00:00:00Z.");
    }
    return date;
};

export const parseChoice = (name, value, choices) => {
    if (value === null) return choices[0];
    if (!choices.includes(value)) throw invalid(`${name} must be one of: ${choices.join(", ")}.`);
    return value;
};

/** Reads the lookup body and returns the trimmed, lower-cased email. */
export const parseEmailBody = async (request) => {
    const text = await request.text();
    let body = null;
    try {
        if (text.length <= MAX_BODY_CHARS) body = JSON.parse(text);
    } catch {
        // handled below: body stays null
    }
    if (!body || typeof body !== "object") throw invalid("The body must be JSON, for example { \"email\": \"member@example.com\" }.");

    const email = typeof body.email === "string" ? body.email.trim().toLowerCase() : "";
    if (email.length > 254 || !/^[^\s@"<>]+@[^\s@"<>]+\.[^\s@"<>]+$/.test(email)) {
        throw invalid("email must be a valid email address.");
    }
    return email;
};
