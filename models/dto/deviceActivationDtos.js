export const requiredText = [
    "device_imei", "permit_holder_name", "permit_holder_mobile", "permit_holder_address",
    "permit_holder_aadhar", "vehicle_no",
];
export const optionalText = ["vehicle_chassis_no","vehicle_engine_no","vehicle_make","vehicle_model","invoice_no","type_tac_no"];
export const requiredIds = ["fk_registration_type","fk_state_id","fk_rto_id","fk_state_backend_map","vehicle_mfg_year"];
export const dates = ["calibration_date","recalibration_date","invoice_date","Installation_date"];

export function activationWriteDto(body) {
    if (!body || typeof body !== "object" || Array.isArray(body)) throw new TypeError("Activation data is required.");
    const source = new Map(Object.entries(body).map(([key,value])=>[key.toLowerCase(),value]));
    const get = (key) => source.get(key.toLowerCase());
    const row = {};
    for (const key of [...requiredText,...optionalText]) {
        const value = get(key);
        if (value == null && optionalText.includes(key)) { row[key] = null; continue; }
        if (typeof value !== "string" || value.length > 4000) throw new TypeError(`Invalid ${key}.`);
        row[key] = value.trim();
    }
    if (!/^\d{15}$/.test(row.device_imei)) throw new TypeError("Invalid device IMEI.");
    for (const key of [...requiredIds,"fk_device_id","fk_dealer_id","panic_count"]) {
        const raw = get(key);
        if (raw == null && !requiredIds.includes(key)) { row[key]=null; continue; }
        const value = typeof raw === "string" && /^\d+$/.test(raw) ? Number(raw) : raw;
        if (!Number.isInteger(value) || value < (requiredIds.includes(key) ? 1 : 0) || value > 2147483647) throw new TypeError(`Invalid ${key}.`);
        row[key] = value;
    }
    for (const key of dates) {
        const raw = get(key);
        if (raw == null || raw === "") { row[key]=null; continue; }
        if (typeof raw !== "string" || !/^\d{4}-\d{2}-\d{2}(?:T.*)?$/.test(raw) || Number.isNaN(Date.parse(raw))) throw new TypeError(`Invalid ${key}.`);
        row[key] = new Date(raw);
    }
    for (const key of ["rc_document_upload","aadhar_document_upload"]) {
        const raw = get(key);
        if (raw == null || raw === "") { row[key] = null; continue; }
        if (typeof raw !== "string" || raw.length > 7_000_000 || !/^[A-Za-z0-9+/]+={0,2}$/.test(raw)) throw new TypeError(`Invalid ${key}.`);
        const bytes=Buffer.from(raw,"base64");
        if (bytes.length < 4 || bytes[0] !== 0xff || bytes[1] !== 0xd8 || bytes[2] !== 0xff ||
            bytes.at(-2) !== 0xff || bytes.at(-1) !== 0xd9) throw new TypeError(`${key} must be a JPEG image.`);
        row[key]=bytes;
    }
    return row;
}
