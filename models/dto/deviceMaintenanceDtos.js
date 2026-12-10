const integer = (key, type = "int", optional = false) => ({ key, type, optional });
const text = (key, optional = true) => ({ key, type: "text", optional });
const date = (key) => ({ key, type: "date", optional: true });

export const maintenanceDtos = {
    vahan_update_misdetail: [
        integer("fk_ar_id", "bigint"), text("invoice_no"), date("invoice_date"),
        date("calibration_date"), date("recalibration"), integer("panic_count", "int", true),
        date("Installation_date"), text("type_tac_no"),
    ],
    vahan_update_simdetail: [
        text("iccid", false), text("PrimaryImsi"), text("PrimaryMsidn"), text("SecondaryImsi"),
        text("SecondaryMsidn"), date("activated_date"), date("valid_till_date"),
    ],
    vahan_update_ar_request_status: [
        integer("fk_ar_id", "bigint"), integer("fk_status"), text("comment"),
    ],
    vahan_vehicle_ar_request_delete: [integer("ar_request_id", "bigint")],
    vahan_sim_provider_update: [integer("device_Id"), integer("integrator_code")],
    DeviceTransfer: [
        integer("id", "bigint"), integer("fk_manufacturer_id"),
        integer("fk_distributor_id"), integer("fk_dealer_id"),
    ],
};

export function maintenanceDto(action, body) {
    if (!body || typeof body !== "object" || Array.isArray(body)) throw new TypeError("Request data is required.");
    const fields = new Map(Object.entries(body).map(([key, value]) => [key.toLowerCase(), value]));
    return maintenanceDtos[action].map(({ key, type, optional }) => {
        const raw = fields.get(key.toLowerCase());
        let value = raw;
        if (raw == null && optional) return { key, type, value: null };
        if (type === "int" || type === "bigint") {
            if ((typeof raw !== "string" || !/^\d+$/.test(raw)) &&
                (typeof raw !== "number" || !Number.isSafeInteger(raw))) throw new TypeError(`Invalid ${key}.`);
            const n = BigInt(raw);
            const max = type === "int" ? 2147483647n : 9223372036854775807n;
            if (n < (optional ? 0n : 1n) || n > max) throw new TypeError(`Invalid ${key}.`);
            value = type === "int" ? Number(n) : n;
        } else if (type === "date") {
            if (typeof raw !== "string" || !/^\d{4}-\d{2}-\d{2}(?:T.*)?$/.test(raw) || Number.isNaN(Date.parse(raw))) {
                throw new TypeError(`Invalid ${key}.`);
            }
            value = new Date(raw);
        } else if (typeof raw !== "string" || (!optional && !raw.trim())) {
            throw new TypeError(`Invalid ${key}.`);
        }
        return { key, type, value };
    });
}
