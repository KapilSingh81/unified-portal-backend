/** Days a device keeps live tracking after the last day of its plan. */
export const GRACE_DAYS = 3;

const DAY = 86400000;
const toMs = (day) => Date.parse(`${day}T00:00:00Z`);

/** `day` (yyyy-mm-dd) plus n days. */
export const addDays = (day, n) => new Date(toMs(day) + n * DAY).toISOString().slice(0, 10);

/** Whole days from today to the last day of a plan; 0 = ends today, negative = over. Null without a plan. */
export const daysLeft = (validTill, today) => (validTill ? Math.round((toMs(validTill) - toMs(today)) / DAY) : null);

/** True once the plan and its grace days are over: live tracking is off until the device is renewed. */
export const isPlanOver = (validTill, today) => validTill != null && daysLeft(validTill, today) < -GRACE_DAYS;

/** A row of live data with everything except `keep` emptied. */
export const hideLive = (row, keep) => Object.fromEntries(Object.entries(row).map(([key, value]) => [key, keep.has(key) ? value : null]));

/** Last day of the plan (yyyy-mm-dd) of customer_device `cd`; null for a device that was never activated or renewed. */
export const VALID_TILL_SQL = `(
  SELECT TOP (1) CONVERT(char(10), cv.next_recharge_date, 23)
  FROM portal_device_master pdm
  JOIN customer_device_validity cv ON cv.fk_device_id = pdm.device_id
  WHERE pdm.imei = cd.device_imei
  ORDER BY cv.id DESC)`;
