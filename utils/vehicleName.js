import { QueryTypes } from "sequelize";
import { sequelize } from "../config/db.config.js";

const isBlank = (v) => !String(v ?? "").trim();

/**
 * Makes sure every customer_device row ({ id, vehicle_no }) has a name to show:
 * its own vehicle_no, else the one from its latest fitment, else "Device-<id>".
 * Same order as Live Tracking. Returns the same array.
 */
export const fillVehicleNames = async (devices) => {
    const missing = devices.filter((d) => isBlank(d.vehicle_no));
    if (!missing.length) return devices;

    const rows = await sequelize.query(
        `SELECT cd.id, fit.vehicle_no
         FROM customer_device cd
         CROSS APPLY (
             SELECT TOP (1) ar.vehicle_no
             FROM portal_device_master pdm
             JOIN device_activation_request ar ON ar.fk_device_id = pdm.device_id
             WHERE pdm.imei = cd.device_imei AND NULLIF(LTRIM(RTRIM(ar.vehicle_no)), '') IS NOT NULL
             ORDER BY ar.id DESC
         ) fit
         WHERE cd.id IN (:ids)`,
        { replacements: { ids: missing.map((d) => Number(d.id)) }, type: QueryTypes.SELECT }
    );
    const fitted = new Map(rows.map((r) => [String(r.id), r.vehicle_no]));
    for (const d of missing) d.vehicle_no = fitted.get(String(d.id)) || `Device-${d.id}`;
    return devices;
};
