/**
 * @file controller/api/cursor.js
 * @description Opaque pagination cursors: base64url of { "id": <last id returned> }.
 */
import { ApiError } from "./apiResponse.js";

const MAX_ID = 2147483647; // Postgres INTEGER

export const encodeCursor = (id) => Buffer.from(JSON.stringify({ id })).toString("base64url");

/** @returns {number|null} The last id returned, or null when no cursor was sent. */
export const decodeCursor = (cursor) => {
    if (cursor === null || cursor === undefined) return null;
    let id;
    try {
        id = JSON.parse(Buffer.from(cursor, "base64url").toString("utf8"))?.id;
    } catch {
        id = null;
    }
    if (!Number.isInteger(id) || id < 1 || id > MAX_ID) {
        throw new ApiError("INVALID_REQUEST", "cursor is not valid. Use the nextCursor value from the previous page.");
    }
    return id;
};
