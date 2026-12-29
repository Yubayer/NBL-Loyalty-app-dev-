/** Helpers shared by the response serializers. */

/** ISO 8601 in UTC without milliseconds, or null. */
export const isoTime = (date) => (date ? new Date(date).toISOString().replace(/\.\d{3}Z$/, "Z") : null);

/** "Sam Lee" → "Sam L.". null when there is no first name; never an email. */
export const shortName = ({ firstName, lastName } = {}) => {
    const first = firstName?.trim();
    if (!first || first.includes("@")) return null;
    const initial = Array.from(lastName?.trim() ?? "")[0];
    return initial ? `${first} ${initial.toUpperCase()}.` : first;
};
