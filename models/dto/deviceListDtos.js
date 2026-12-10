import { stockFilters } from "./deviceDtos.js";

export function deviceListDto(body) {
    const dto = stockFilters(body);
    const fields = new Map(Object.entries(body ?? {}).map(([key,value])=>[key.toLowerCase(),value]));
    const read = (key) => {
        const raw = fields.get(key) ?? 0;
        const value = typeof raw === "string" && /^\d+$/.test(raw) ? Number(raw) : raw;
        if (!Number.isInteger(value) || value < 0 || value > 2147483647) throw new TypeError(`Invalid ${key}.`);
        return value;
    };
    return {...dto,employeeId:read("employeeid"),distributorId:read("distributerid"),statusId:read("statusid")};
}