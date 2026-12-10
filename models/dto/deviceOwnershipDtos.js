export function deviceOwnershipDto(body, mode) {
    const int = (value, key) => {
        if (typeof value === "string" && /^\d+$/.test(value)) value = Number(value);
        if (!Number.isInteger(value) || value < 1 || value > 2147483647) throw new TypeError(`Invalid ${key}.`);
        return value;
    };
    if (mode === "activation") {
        if (!body || typeof body !== "object") throw new TypeError("Device data is required.");
        return { imei: body.device_imei, customer: int(body.employeeId ?? body.EmployeeId, "EmployeeId") };
    }
    if (mode === "bulk") {
        if (!Array.isArray(body?.imeiList) || !body.imeiList.length || body.imeiList.length > 1000) {
            throw new TypeError("Provide between 1 and 1,000 IMEIs.");
        }
        return {
            customer: int(body.fk_customer_id, "fk_customer_id"),
            rows: body.imeiList.map((item) => ({ imei_no: typeof item?.imei_no === "string" ? item.imei_no.trim() : "" })),
        };
    }
    if (!Array.isArray(body) || !body.length || body.length > 1000) {
        throw new TypeError("Provide between 1 and 1,000 devices.");
    }
    return body.map((item) => ({
        device_id: int(item?.device_id, "device_id"),
        fk_manufacture_id: int(item?.fk_manufacture_id, "fk_manufacture_id"),
        fk_customer_id: int(item?.fk_customer_id, "fk_customer_id"),
    }));
}

export function deviceRemovalDto(body, action) {
    const positive = (raw, name) => {
        const value = typeof raw === "string" && /^\d+$/.test(raw) ? Number(raw) : raw;
        if (!Number.isInteger(value) || value < 1 || value > 2147483647) throw new TypeError(`Invalid ${name}.`);
        return value;
    };
    if (action === "RemoveDeviceData") return { id: positive(body?.device_id, "device_id") };
    if (action === "vahan_device_unlink_bulk") return deviceOwnershipDto(body, "bulk");
    if (!Array.isArray(body) || !body.length || body.length > 1000) throw new TypeError("Provide between 1 and 1,000 devices.");
    return { rows: body.map((r) => ({
        device_id: positive(r?.device_id, "device_id"),
        fk_manufacture_id: positive(r?.fk_manufacture_id, "fk_manufacture_id"),
        fk_distributor_id: r?.fk_distributor_id == null ? null : positive(r.fk_distributor_id, "fk_distributor_id"),
        fk_dealer_id: r?.fk_dealer_id == null ? null : positive(r.fk_dealer_id, "fk_dealer_id"),
    })) };
}
