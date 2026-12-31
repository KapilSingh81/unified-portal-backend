import { QueryTypes } from "sequelize";
import { sequelize } from "../../config/db.config.js";
import { hasFcmKey } from "../../config/firebase.config.js";
import { getNowIstStr } from "../../controller/durationController.js";
import { ACTIVATION_APPLY } from "../../utils/activationStart.js";
import { daysLeft, GRACE_DAYS, isPlanOver, VALID_TILL_SQL } from "../../utils/devicePlan.js";
import { getActor } from "../../utils/helper.js";
import { OVERSPEED_APPLY } from "../../utils/overspeed.js";
import { isCustomer } from "../../utils/userType.js";
import { fillVehicleNames } from "../../utils/vehicleName.js";
import { sendToUsers } from "../notificationService/fcmService.js";
import { sendWaitingPromotions } from "../notificationService/promotionalService.js";
import { DEVICE_FLAGS_APPLY, DEVICE_FLAGS_SELECT, DEVICE_OWNER_JOIN, loadAlertCheck } from "./alertSettingService.js";

/**
 * Sends new vehicle alerts to the phones of the device's customer, when the customer has that alert on.
 *
 * Every notification comes from tbl_alert_log. Each row is claimed with issync = 1 in one step, so two running servers
 * never send the same alert twice. A claimed alert is not tried again.
 * Most rows are written by the DB trigger on tbl_last_eventdata (issync NULL). Overspeed, parking, door, stoppage and
 * subscription are worked out here and logged with issync = 0, one row per event. The trigger's own overspeed rows are
 * not sent: it adds one for every packet and does not know the limit saved in Vehicle Master.
 */
const INTERVAL_MS = Math.max(2000, Number(process.env.ALERT_NOTIFY_INTERVAL_MS) || 5000);
const BATCH = 200;
const OVERSPEED = 3;
const PARKING = 9;
const DOOR = 10;
const STOPPAGE = 11;
const SUBSCRIPTION = 12;
const PROMOTIONAL = 13; // sent by promotionalService
const OWN_TYPES = new Set([OVERSPEED, PARKING, DOOR, STOPPAGE, SUBSCRIPTION]);
/** Ignition off for this long = a stoppage. */
const STOPPAGE_MINUTES = Math.max(1, Number(process.env.STOPPAGE_ALERT_MINUTES) || 10);
/** Days before the last day of the plan that send a reminder; -1 = plan over, below the grace days = live tracking stopped. */
const TRACKING_STOPPED = -GRACE_DAYS - 1;
const PLAN_STEPS = [TRACKING_STOPPED, -1, 0, 1, 3, 7];
const PLAN_CHECK_MS = 10 * 60 * 1000;
const PLAN_FROM_HOUR = 9; // no reminders at night
const STOP_GEOFENCE = 701; // geofence of a route stop, follows the Geofence switch

const onOff = (v) => (Number(v) === 1 ? "ON" : "OFF");
const geofence = (a) => (Number(a.geofence_status) === 1 ? "Entered geofence" : "Left geofence");
const showDay = (day) => day.split("-").reverse().join("-");
const planText = (step, left, till) => {
    if (step === TRACKING_STOPPED) return `Plan ended on ${showDay(till)}. Live tracking has stopped, please renew`;
    if (step === -1) return `Plan ended on ${showDay(till)}. Renew now to keep live tracking`;
    if (step === 0) return "Plan ends today. Please renew";
    return `Plan ends in ${left} day${left === 1 ? "" : "s"}, on ${showDay(till)}. Please renew`;
};
const TEXT = {
    1: (a) => `Ignition ${onOff(a.di1)}`,
    2: (a) => `AC ${onOff(a.di2)}`,
    3: (a) => `Overspeed: ${Math.round(a.speed)} km/h (limit ${a.overspeed_limit})`,
    4: (a) => (Number(a.epc) === 1 ? "Main power connected" : "Main power disconnected"),
    5: () => "Device tamper alert",
    6: () => "SOS alert",
    7: geofence,
    8: () => "Engine stopped by immobilizer",
    [PARKING]: (a) => `Parking mode ${onOff(a.state)}`,
    [DOOR]: (a) => (a.state === "1" ? "Door opened" : "Door closed"),
    [STOPPAGE]: () => `Vehicle stopped for more than ${STOPPAGE_MINUTES} minutes`,
    [SUBSCRIPTION]: (a) => planText(a.step, a.left, a.valid_till),
    14: () => "Device battery is low",
    17: (a) => `Ignition ${onOff(a.di1)} while parked`,
    18: () => "Vehicle moved from its parking place",
    [STOP_GEOFENCE]: geofence,
};

const select = (sql, replacements = {}) => sequelize.query(sql, { replacements, type: QueryTypes.SELECT });

const claimAlerts = async () => (await select(
    `UPDATE TOP (${BATCH}) a SET issync = 1
     OUTPUT inserted.fk_device_id AS id, CONVERT(varchar(19), inserted.time_stamp, 120) AS time, inserted.alert_type,
            inserted.latitude, inserted.longitude, inserted.speed, inserted.di1, inserted.di2, inserted.epc, inserted.geofence_status,
            inserted.alert_json
     FROM tbl_alert_log a WITH (ROWLOCK, READPAST)
     WHERE (a.issync = 0 OR (a.issync IS NULL AND a.alert_type <> ${OVERSPEED})) AND a.alert_type <> ${PROMOTIONAL}
       AND a.creation_time > DATEADD(MINUTE, -2, GETDATE()) AND a.time_stamp > DATEADD(MINUTE, -15, GETDATE())`
)).map(({ alert_json, ...a }) => ({ ...a, ...(OWN_TYPES.has(a.alert_type) && alert_json ? JSON.parse(alert_json) : {}) }));

/** Puts an alert found here into tbl_alert_log, ready to send. `info` = what its text needs. */
const logAlert = ({ id, time, alert_type, latitude = null, longitude = null, speed = null }, info) => {
    const replacements = { id, time, alert_type, latitude, longitude, speed, info: JSON.stringify(info) };
    // An overspeed row of the trigger for the same packet is used instead of adding a second one
    return sequelize.query(
        `UPDATE TOP (1) tbl_alert_log SET issync = 0, alert_json = :info
         WHERE fk_device_id = :id AND alert_type = :alert_type AND alert_type = ${OVERSPEED} AND issync IS NULL
           AND CONVERT(varchar(19), time_stamp, 120) = :time AND creation_time > DATEADD(HOUR, -1, GETDATE());
         IF @@ROWCOUNT = 0
           INSERT INTO tbl_alert_log (fk_device_id, time_stamp, alert_type, latitude, longitude, speed, alert_json, creation_time, issync)
           VALUES (:id, CONVERT(datetime, :time, 120), :alert_type, :latitude, :longitude, :speed, :info, GETDATE(), 0);
         ELSE
           UPDATE tbl_alert_log SET creation_time = GETDATE()
           WHERE fk_device_id = :id AND alert_type = :alert_type AND issync = 0;`,
        { replacements }
    );
};

/** True for the one server that changed the state. */
const setOver = async (id, isOver) => {
    await sequelize.query(
        `INSERT INTO device_overspeed_state (fk_device_id, is_over, updated_at)
         SELECT :id, 0, SYSDATETIMEOFFSET()
         WHERE NOT EXISTS (SELECT 1 FROM device_overspeed_state WITH (UPDLOCK, HOLDLOCK) WHERE fk_device_id = :id)`,
        { replacements: { id } }
    );
    const rows = await select(
        `UPDATE device_overspeed_state SET is_over = :isOver, updated_at = SYSDATETIMEOFFSET()
         OUTPUT inserted.fk_device_id WHERE fk_device_id = :id AND is_over <> :isOver`,
        { id, isOver: isOver ? 1 : 0 }
    );
    return rows.length > 0;
};

/** Logs new overspeed events. One ends when the speed is back within the limit or the device was silent for an hour. */
const findOverspeed = async () => {
    const rows = await select(
        `SELECT cd.id, CONVERT(varchar(19), le.time_stamp, 120) AS time, le.latitude, le.longitude, le.speed, os.overspeed_limit,
                CASE WHEN le.speed > os.overspeed_limit AND le.time_stamp > DATEADD(HOUR, -1, GETDATE()) THEN 1 ELSE 0 END AS over_now
         FROM customer_device cd
         JOIN tbl_last_eventdata le ON le.fk_device_id = cd.id
         LEFT JOIN device_overspeed_state st ON st.fk_device_id = cd.id
         ${OVERSPEED_APPLY}
         WHERE (ISNULL(st.is_over, 0) = 0 AND le.speed > os.overspeed_limit AND le.time_stamp > DATEADD(MINUTE, -15, GETDATE()))
            OR (st.is_over = 1 AND (os.overspeed_limit IS NULL OR le.speed <= os.overspeed_limit
                                    OR le.time_stamp <= DATEADD(HOUR, -1, GETDATE())))`
    );
    for (const row of rows) {
        const isOver = Number(row.over_now) === 1;
        if (await setOver(row.id, isOver) && isOver) {
            await logAlert({ ...row, alert_type: OVERSPEED }, { overspeed_limit: row.overspeed_limit });
        }
    }
};

/** Saves a new state. True only for the one server that changed it; `first` also counts the very first state as a change. */
const setState = async (id, type, state, first = false) => {
    const [added] = await select(
        `INSERT INTO device_alert_state (fk_device_id, alert_type, state, updated_at)
         OUTPUT inserted.fk_device_id
         SELECT :id, :type, :state, SYSDATETIMEOFFSET()
         WHERE NOT EXISTS (SELECT 1 FROM device_alert_state WITH (UPDLOCK, HOLDLOCK) WHERE fk_device_id = :id AND alert_type = :type)`,
        { id, type, state }
    );
    if (added) return first;
    const changed = await select(
        `UPDATE device_alert_state SET state = :state, updated_at = SYSDATETIMEOFFSET()
         OUTPUT inserted.fk_device_id WHERE fk_device_id = :id AND alert_type = :type AND state <> :state`,
        { id, type, state }
    );
    return changed.length > 0;
};

/** Logs parking mode and door switched, vehicle stopped. The first state seen of a device is only remembered. */
const findStateChanges = async () => {
    const rows = await select(
        `SELECT cd.id, x.alert_type, x.state, CONVERT(varchar(19), le.time_stamp, 120) AS time,
                CONVERT(varchar(19), GETDATE(), 120) AS now, le.latitude, le.longitude,
                CASE WHEN le.time_stamp > DATEADD(MINUTE, -15, GETDATE()) THEN 1 ELSE 0 END AS is_fresh
         FROM customer_device cd
         JOIN tbl_last_eventdata le ON le.fk_device_id = cd.id
         LEFT JOIN tbl_last_status_eventdata ls ON ls.fk_device_id = cd.id
         OUTER APPLY (SELECT TOP (1) m.enable_parking FROM customer_device_meta_data m WHERE m.fk_device_id = cd.id ORDER BY m.id DESC) md
         CROSS APPLY (VALUES
             (${PARKING}, CASE WHEN md.enable_parking = 1 THEN '1' ELSE '0' END),
             (${DOOR}, CASE WHEN le.di3 = 1 THEN '1' WHEN le.di3 = 0 THEN '0' END),
             (${STOPPAGE}, CASE WHEN le.di1 = 0 AND DATEDIFF(MINUTE, ls.engine_status_time, le.time_stamp) >= ${STOPPAGE_MINUTES} THEN '1' ELSE '0' END)
         ) x (alert_type, state)
         LEFT JOIN device_alert_state st ON st.fk_device_id = cd.id AND st.alert_type = x.alert_type
         WHERE x.state IS NOT NULL AND (st.state IS NULL OR st.state <> x.state)`
    );
    for (const row of rows) {
        if (!(await setState(row.id, row.alert_type, row.state))) continue;
        if (row.alert_type === PARKING) await logAlert({ ...row, time: row.now }, { state: row.state }); // switched by a person, not by a packet
        else if (row.is_fresh && !(row.alert_type === STOPPAGE && row.state === "0")) await logAlert(row, { state: row.state });
    }
};

let nextPlanCheck = 0;
/** Logs reminders about the last day of the plan, each step once. A renewal starts them again. */
const findPlanEnds = async () => {
    if (Date.now() < nextPlanCheck) return;
    nextPlanCheck = Date.now() + PLAN_CHECK_MS;
    const now = getNowIstStr();
    if (Number(now.slice(11, 13)) < PLAN_FROM_HOUR) return;
    const rows = await select(`SELECT p.* FROM (SELECT cd.id, ${VALID_TILL_SQL} AS valid_till FROM customer_device cd) p WHERE p.valid_till IS NOT NULL`);
    for (const row of rows) {
        const left = daysLeft(row.valid_till, now.slice(0, 10));
        const step = PLAN_STEPS.find((s) => left <= s);
        // A plan that was over long ago is no news
        if (step === undefined || left < TRACKING_STOPPED - 1) continue;
        if (await setState(row.id, SUBSCRIPTION, `${row.valid_till}:${step}`, true)) {
            await logAlert({ id: row.id, alert_type: SUBSCRIPTION, time: now }, { valid_till: row.valid_till, step, left });
        }
    }
};

const getOwners = async (ids) => {
    const rows = await select(
        `SELECT cd.id, cd.vehicle_no, cd.CentralUserId AS user_id, ${DEVICE_FLAGS_SELECT}, act.activated_at, ${VALID_TILL_SQL} AS valid_till
         FROM customer_device cd ${DEVICE_OWNER_JOIN} ${DEVICE_FLAGS_APPLY} ${ACTIVATION_APPLY}
         WHERE cd.id IN (:ids)`,
        { ids }
    );
    await fillVehicleNames(rows);
    return new Map(rows.map((r) => [Number(r.id), r]));
};

const notify = async (alerts) => {
    const known = alerts.filter((a) => TEXT[a.alert_type]);
    if (!known.length) return;
    const devices = await getOwners([...new Set(known.map((a) => Number(a.id)))]);
    const customers = new Set();
    for (const id of new Set([...devices.values()].map((d) => d.user_id))) {
        if (isCustomer((await getActor(id))?.user.role)) customers.add(id);
    }
    const isOn = await loadAlertCheck([...customers]);
    const today = getNowIstStr().slice(0, 10);

    for (const a of known) {
        const device = devices.get(Number(a.id));
        if (!device) continue;
        const isPlanInfo = a.alert_type === SUBSCRIPTION;
        // Same rule as live tracking: nothing from before the activation or after the plan is over
        if (!isPlanInfo && (!device.activated_at || a.time < device.activated_at || isPlanOver(device.valid_till, today))) continue;
        const alertId = a.alert_type === STOP_GEOFENCE ? 7 : a.alert_type;
        if (!customers.has(device.user_id) || !isOn(device.user_id, isPlanInfo ? null : device, alertId)) continue;
        const [day, clock] = a.time.split(" ");
        try {
            await sendToUsers(device.user_id, {
                title: device.vehicle_no,
                body: isPlanInfo ? TEXT[a.alert_type](a) : `${TEXT[a.alert_type](a)} at ${clock}, ${showDay(day)}`,
                data: {
                    type: isPlanInfo ? "SUBSCRIPTION" : "VEHICLE_ALERT", alert_id: alertId, device_id: device.id, vehicle_no: device.vehicle_no,
                    time: a.time, latitude: a.latitude, longitude: a.longitude,
                },
            });
        } catch (err) {
            console.error("alert not sent:", err.message);
        }
    }
};

const step = async (work) => {
    try {
        await work();
    } catch (err) {
        console.error("alert notifier error:", err.message);
    }
};

let timer = null;
const loop = async () => {
    await step(findOverspeed);
    await step(findStateChanges);
    await step(findPlanEnds);
    await step(async () => notify(await claimAlerts()));
    await step(sendWaitingPromotions);
    timer = setTimeout(loop, INTERVAL_MS);
};

export const startAlertNotifier = () => {
    if (timer) return;
    // Without the key nothing can be sent; claiming the alerts would take them away from the server that has it
    if (!hasFcmKey()) {
        console.error("❌ Alert notifier not started: Firebase service account key is missing");
        return;
    }
    console.log(`✅ Alert notifier started (every ${INTERVAL_MS / 1000}s)`);
    timer = setTimeout(loop, 0);
};
