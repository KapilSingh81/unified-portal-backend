import { QueryTypes } from "sequelize";
import { sequelize } from "../config/db.config.js";
import { hideLive } from "./devicePlan.js";

/** A device's data counts only from its first activation. Times are "yyyy-mm-dd hh:mm:ss" (IST), as in the event tables. */
const NEVER = "9999-12-31 23:59:59";

export const later = (a, b) => (a > b ? a : b);

/** First activation of customer_device `cd`. Rows without the exact time fall back to the start of the activation day. */
export const ACTIVATION_APPLY = `OUTER APPLY (
  SELECT TOP (1) CONVERT(varchar(19), COALESCE(cv.activated_at, cv.creation_time, cv.customer_recharge_date), 120) AS activated_at, cv.activated_odometer
  FROM portal_device_master pdm
  JOIN customer_device_validity cv ON cv.fk_device_id = pdm.device_id
  WHERE pdm.imei = cd.device_imei AND cv.next_recharge_date IS NOT NULL
  ORDER BY cv.id DESC
) act`;

/** Saves the time and odometer of the first activation; call it only for devices that had no validity before. */
export const markActivated = (deviceIds, nowIst, transaction) =>
  deviceIds.length
    ? sequelize.query(
        `UPDATE cv SET activated_at = :nowIst, activated_odometer = (
           SELECT TOP (1) le.soft_odometer FROM customer_device cd JOIN tbl_last_eventdata le ON le.fk_device_id = cd.id
           WHERE cd.device_imei = pdm.imei)
         FROM customer_device_validity cv JOIN portal_device_master pdm ON pdm.device_id = cv.fk_device_id
         WHERE cv.fk_device_id IN (:deviceIds) AND cv.activated_at IS NULL`,
        { replacements: { deviceIds, nowIst }, type: QueryTypes.UPDATE, transaction }
      )
    : null;

/** customer_device ids -> function (id) giving the time its data starts; far in the future for a device never activated. */
export const getDataStarts = async (ids) => {
  const rows = ids.length
    ? await sequelize.query(`SELECT cd.id, act.activated_at FROM customer_device cd ${ACTIVATION_APPLY} WHERE cd.id IN (:ids)`,
        { replacements: { ids }, type: QueryTypes.SELECT })
    : [];
  const starts = new Map(rows.map((row) => [Number(row.id), row.activated_at]));
  return (id) => starts.get(Number(id)) ?? NEVER;
};

/**
 * Last packet of a device (row with activated_at, activated_odometer, last_time) as seen since its activation: an older packet
 * is hidden except for the `keep` fields, distances and "since" times do not go back before the activation.
 */
export const sinceActivation = (row, keep) => {
  const { activated_at: start, activated_odometer: base, last_time: last } = row;
  if (!start || !last || last < start) return hideLive(row, keep);
  const out = { ...row };
  for (const key of ["ls_time", "engine_time"]) if (out[key]) out[key] = later(out[key], start);
  if (base != null && row.soft_odometer != null) {
    const km = Math.round(Math.max(0, row.soft_odometer - base) * 100) / 100;
    out.soft_odometer = km;
    if (last.slice(0, 10) === start.slice(0, 10)) out.day_distance = km;
  }
  return out;
};
