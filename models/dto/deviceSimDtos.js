export function parseSimRefresh(query) {
    if (typeof query.iccid !== "string" || !/^[A-Za-z0-9]{19,20}$/.test(query.iccid)) {
        throw new TypeError("Invalid ICCID.");
    }
    return query.iccid;
}