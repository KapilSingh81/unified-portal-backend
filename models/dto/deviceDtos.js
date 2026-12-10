export function stockFilters(body) {
    const values = new Map(Object.entries(body ?? {}).map(([key, value]) => [key.toLowerCase(), value]));
    function integer(name, fallback, positive = false) {
        const value = values.get(name);
        if (value == null) return fallback;
        const number = typeof value === "string" && /^-?\d+$/.test(value) ? Number(value) : value;
        if (!Number.isInteger(number) || number < -2147483648 || number > 2147483647) {
            throw new TypeError(`Invalid ${name}`);
        }
        return positive && number <= 0 ? fallback : number;
    }

    const search = values.get("searchterm") ?? "";
    const onlyWithStatus = values.get("onlywithdevicestatus") ?? false;
    if (typeof search !== "string" || typeof onlyWithStatus !== "boolean") {
        throw new TypeError("Invalid searchTerm or onlyWithDeviceStatus");
    }

    return {
        manufacturerId: integer("manufacturerid", 0),
        deviceTypeId: integer("devicetypeid", 0),
        pageNumber: integer("pagenumber", 1, true),
        pageSize: integer("pagesize", 10, true),
        search: search.trim(),
        maxDevices: Math.max(0, integer("maxdevices", 0)),
        dealerId: integer("delaerid", 0),
        onlyWithStatus,
    };
}

export function uploadReferences(query) {
    const fields = {
        fk_device_type_id: "fk_device_type_id", fk_device_make_id: "fk_make_id",
        fk_device_model_id: "fk_model_id", fk_sim_type_id: "fk_sim_type_id",
        fk_vahan_backend_id: "backend_id",
    };
    return Object.fromEntries(Object.entries(fields).map(([field, key]) => {
        const raw = query[key];
        const value = Number(raw);
        if (typeof raw !== "string" || !/^\d+$/.test(raw) || value <= 0 || value > 2147483647) {
            throw new TypeError(`Invalid ${key}.`);
        }
        return [field, value];
    }));
}

export function deviceRowErrors({ uid, imei, iccid }) {
    const errors = [];
    if (!/^(?:[A-Za-z0-9]{13}|[A-Za-z0-9]{15})$/.test(uid)) errors.push("Invalid UID");
    if (!/^\d{15}$/.test(imei)) errors.push("Invalid IMEI");
    if (!/^[A-Za-z0-9]{19,20}$/.test(iccid)) errors.push("Invalid ICCID");
    return errors;
}

export function deviceWriteDto(body, update) {
    if (!body || typeof body !== "object" || Array.isArray(body)) throw new TypeError("Device data is required.");
    const dto = {};
    for (const key of ["uid", "imei", "iccid"]) {
        dto[key] = typeof body[key] === "string" ? body[key].trim() : "";
    }
    for (const key of ["fk_device_type_id", "fk_device_make_id", "fk_device_model_id", "fk_sim_type_id", "fk_vahan_backend_id", ...(update ? ["device_id"] : [])]) {
        const raw = body[key];
        const value = typeof raw === "string" && /^\d+$/.test(raw) ? Number(raw) : raw;
        if (update && key === "fk_device_type_id" && value == null) {
            dto[key] = null;
            continue;
        }
        if (!Number.isInteger(value) || value <= 0 || value > 2147483647) throw new TypeError(`Invalid ${key}.`);
        dto[key] = value;
    }
    return dto;
}
