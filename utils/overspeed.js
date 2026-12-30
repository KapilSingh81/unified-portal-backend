import { QueryTypes } from "sequelize";
import { sequelize } from "../config/db.config.js";
import { INACTIVE_GAP_SECONDS, isValidCoord } from "../controller/durationController.js";
import { formatDuration, getDistance, toMs } from "./helper.js";

/**
 * Speed limit (km/h) of customer_device `cd` as `os.overspeed_limit`: the one saved in Vehicle Master for the vehicle the
 * device is fitted in, else the device's own (customer_device_meta_data). NULL = no limit, no overspeed alerts.
 */
export const OVERSPEED_APPLY = `OUTER APPLY (
  SELECT COALESCE(
    (SELECT TOP (1) mv.overspeed_limit
     FROM master_vehicle mv
     WHERE mv.user_id = cd.CentralUserId AND mv.is_deleted = 0
       AND mv.reg_no = REPLACE(REPLACE(COALESCE(NULLIF(LTRIM(RTRIM(cd.vehicle_no)), ''), (
         SELECT TOP (1) ar.vehicle_no
         FROM portal_device_master pdm
         JOIN device_activation_request ar ON ar.fk_device_id = pdm.device_id
         WHERE pdm.imei = cd.device_imei AND NULLIF(LTRIM(RTRIM(ar.vehicle_no)), '') IS NOT NULL
         ORDER BY ar.id DESC)), ' ', ''), '-', '')
     ORDER BY mv.pk_vehicle_id DESC),
    (SELECT TOP (1) NULLIF(m.overspeed_limit, 0) FROM customer_device_meta_data m WHERE m.fk_device_id = cd.id)
  ) AS overspeed_limit
) os`;

/** customer_device ids -> function (id) giving the speed limit of the device's vehicle, or null. */
export const getOverspeedLimits = async (ids) => {
  const rows = ids.length
    ? await sequelize.query(`SELECT cd.id, os.overspeed_limit FROM customer_device cd ${OVERSPEED_APPLY} WHERE cd.id IN (:ids)`,
        { replacements: { ids }, type: QueryTypes.SELECT })
    : [];
  const limits = new Map(rows.map((row) => [Number(row.id), Number(row.overspeed_limit) || null]));
  return (id) => limits.get(Number(id)) ?? null;
};

const coord = (p) => (isValidCoord(p) ? { latitude: Number(p.latitude), longitude: Number(p.longitude) } : { latitude: null, longitude: null });

/**
 * Overspeed events of one device: from the first point above the limit to the first point back at or below it.
 * When the data stops (end of range or a gap over 1 hour) the event ends at its last point above the limit.
 */
export const computeOverspeed = (points, limit, minSeconds = 0, window = null) => {
  const events = [];
  let count = 0;
  let totalSeconds = 0;
  let maxSpeed = 0;
  if (!(limit > 0)) return { count, totalSeconds, maxSpeed, events };

  let seg = null;
  const extend = (p) => {
    if (!isValidCoord(p)) return;
    if (seg.lastValid) {
      const a = coord(seg.lastValid);
      const b = coord(p);
      seg.distance += getDistance(a.latitude, a.longitude, b.latitude, b.longitude);
    }
    seg.lastValid = p;
  };
  const close = (end) => {
    const seconds = (toMs(end.time) - toMs(seg.start.time)) / 1000;
    if (seconds >= minSeconds) {
      const index = count++;
      totalSeconds += seconds;
      maxSpeed = Math.max(maxSpeed, seg.maxSpeed);
      if (window && index >= window.offset && index < window.offset + window.limit) {
        const from = coord(seg.start);
        const to = coord(end);
        events.push({
          from_time: seg.start.time,
          to_time: end.time,
          duration: formatDuration(seconds),
          distance_km: seg.distance.toFixed(2),
          max_speed: seg.maxSpeed,
          start_latitude: from.latitude,
          start_longitude: from.longitude,
          end_latitude: to.latitude,
          end_longitude: to.longitude,
          start_location: null,
          end_location: null,
        });
      }
    }
    seg = null;
  };

  for (let i = 0; i < points.length; i++) {
    const p = points[i];
    if (seg && (toMs(p.time) - toMs(points[i - 1].time)) / 1000 > INACTIVE_GAP_SECONDS) close(seg.last);

    const speed = Number(p.speed) || 0;
    if (speed > limit) {
      seg ??= { start: p, last: p, lastValid: null, distance: 0, maxSpeed: speed };
      extend(p);
      seg.last = p;
      seg.maxSpeed = Math.max(seg.maxSpeed, speed);
    } else if (seg) {
      extend(p);
      close(p);
    }
  }
  if (seg) close(seg.last);

  return { count, totalSeconds, maxSpeed, events };
};
