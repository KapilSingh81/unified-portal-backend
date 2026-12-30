import { QueryTypes } from "sequelize";
import { sequelize } from "../../config/db.config.js";
import { hideLive, isPlanOver } from "../../utils/devicePlan.js";
import { ACTIVATION_APPLY, sinceActivation } from "../../utils/activationStart.js";
import { OVERSPEED_APPLY } from "../../utils/overspeed.js";
import { INACTIVE_GAP_SECONDS, getNowIstStr, isValidCoord } from "../../controller/durationController.js";

/**
 * Live data poller.
 *
 * Every LIVE_DATA_INTERVAL_MS (default 5s) ONE query reads
 *   customer_device + tbl_last_eventdata + tbl_last_status_eventdata
 *   + customer_device_meta_data + customer_device_validity
 * for all devices, builds the live payload per device, and diffs it against
 * the previous tick. Only devices whose data actually changed get a new
 * `version`, so the API can return just the changes (?since=<version>).
 *
 * The DB load stays at 1 query per interval regardless of how many users
 * are watching.
 */

const INTERVAL_MS = Math.max(2000, Number(process.env.LIVE_DATA_INTERVAL_MS) || 5000);
const TOMBSTONE_TTL_MS = 10 * 60 * 1000; // remember removed devices for 10 min
const BOOT_TIME = Date.now();

// fk_device_type -> protocol name (no master table for this in the DB yet)
const DEVICE_TYPE_NAMES = { 43: "FMB120" };

/** deviceId -> { deviceId, userId, base, hash, statusLabel, statusSince, version } */
const cache = new Map();
/** deviceId -> { userId, version } for devices that disappeared */
const removed = new Map();
/** called after every successful refresh (used by the SSE stream) */
const tickListeners = new Set();

let currentVersion = 0;
let lastTickAt = null;
let timer = null;
let running = false;
let readyResolve;
const ready = new Promise((r) => (readyResolve = r));

// ---------------------------------------------------------------- helpers

const num = (v, def = 0) => (v === null || v === undefined || v === "" ? def : Number(v));
const numOrNull = (v) => (v === null || v === undefined || v === "" ? null : Number(v));
const isoOrNull = (s) => (s && !s.startsWith("1900") && !s.startsWith("1970") ? s : null);
const strToMs = (s) => Date.parse(`${s.replace(" ", "T")}Z`); // IST-naive strings, compared to IST-naive now
const normId = (id) => String(id).toLowerCase();

/** "2 days 3 hours 2 min 08 sec" (leading zero units left out, e.g. "5 min 08 sec") */
const formatSpan = (seconds) => {
    const s = Math.max(0, Math.floor(seconds));
    const d = Math.floor(s / 86400);
    const h = Math.floor((s % 86400) / 3600);
    const m = Math.floor((s % 3600) / 60);
    const sec = String(s % 60).padStart(2, "0");
    const parts = [];
    if (d) parts.push(`${d} ${d === 1 ? "day" : "days"}`);
    if (d || h) parts.push(`${h} ${h === 1 ? "hour" : "hours"}`);
    if (d || h || m) parts.push(`${m} min`);
    parts.push(`${sec} sec`);
    return parts.join(" ");
};

const STATUS_LABELS = {
    idle: "Idle since",
    stop: "Stopped since",
    inactive: "Offline since",
};

/**
 * Ignition comes from tbl_last_status_eventdata (status 1 = on), or di1 when a device has no row there.
 * Speed comes from the last packet: the status table is written only when the status changes, so its speed stays old.
 */
const ignitionAndSpeed = (r) => {
    const hasStatusRow = r.ls_status !== null && r.ls_status !== undefined;
    return {
        on: hasStatusRow ? Number(r.ls_status) === 1 : Number(r.di1) === 1,
        speed: num(r.speed ?? r.ls_speed),
    };
};

/**
 * nodata   : no last packet or no valid location
 * inactive : last packet older than 1 hour (Offline)
 * running  : status 1 and speed > 0
 * idle     : status 1 and speed 0
 * stop     : status 0
 */
const classify = (r, nowMs) => {
    const last = isoOrNull(r.last_time);
    if (!last || !isValidCoord(r)) return "nodata";
    if ((nowMs - strToMs(last)) / 1000 > INACTIVE_GAP_SECONDS) return "inactive";
    const { on, speed } = ignitionAndSpeed(r);
    if (on && speed > 0) return "running";
    if (on) return "idle";
    return "stop";
};

/** Internal battery % from IPV (Li-ion cell voltage) */
const batteryInfo = (ipv, epc) => {
    const v = num(ipv);
    let pct;
    if (v >= 4.0) pct = 100;
    else if (v >= 3.9) pct = 80;
    else if (v >= 3.8) pct = 60;
    else if (v >= 3.7) pct = 40;
    else if (v >= 3.6) pct = 20;
    else if (v > 0) pct = 10;
    else pct = 0;

    const color = pct >= 60 ? "green" : pct >= 30 ? "orange" : "red";
    let icon;
    if (Number(epc) === 1) icon = "battery_charging_full";
    else if (pct === 0) icon = "battery_alert";
    else if (pct >= 100) icon = "battery_full";
    else icon = `battery_${Math.max(1, Math.round((pct / 100) * 6))}_bar`;

    return { status: `${pct}%`, color, icon };
};

const daysUntil = (dateStr, todayStr) => {
    if (!dateStr) return null;
    return Math.round((Date.parse(`${dateStr}T00:00:00Z`) - Date.parse(`${todayStr}T00:00:00Z`)) / 86400000);
};

// ---------------------------------------------------------------- query

const LIVE_SQL = `
SELECT cd.id                                         AS device_id,
       cd.CentralUserId                              AS user_id,
       cd.device_uid, cd.device_imei, cd.fk_device_type, cd.fk_vehicle_type,
       COALESCE(NULLIF(LTRIM(RTRIM(cd.vehicle_no)), ''), fit.vehicle_no) AS vehicle_no, cd.sim_phone_number,
       CONVERT(varchar(10), cd.installation_on, 120) AS installation_on,

       CONVERT(varchar(19), le.time_stamp, 120)      AS last_time,
       CONVERT(varchar(19), le.gps_time_stamp, 120)  AS gps_time,
       le.gps_status, le.latitude, le.longitude, le.location, le.heading, le.speed,
       le.sat_count, le.altitude, le.pdop, le.hdop, le.vdop, le.operator_name, le.vendor_code,
       le.oil, le.di1, le.di2, le.di3, le.di4, le.di5, le.di6,
       le.do1, le.do2, le.do3, le.do4, le.do5, le.do6,
       le.al1, le.al2, le.al3, le.al4,
       le.epc, le.epv, le.ipv, le.sos, le.tampor,
       le.temp_1, le.temp_2, le.temp_3, le.temp_4,
       le.harsh_b, le.hasrh_a, le.sharp_turn, le.packet_type, le.bitflag, le.start_stop_status,
       le.enable_parking AS le_enable_parking, le.fw_version, le.client_socket,
       le.server_socket, le.day_distance, le.soft_odometer, le.odometer,

       ls.status                                     AS ls_status,
       ls.speed                                      AS ls_speed,
       CONVERT(varchar(19), ls.time_stamp, 120)      AS ls_time,
       CONVERT(varchar(19), ls.engine_status_time, 120) AS engine_time,

       md.is_ignition_enable, md.is_ac_enable, md.is_door_enable, md.is_temp_enable,
       os.overspeed_limit, md.enable_parking, md.parking_latitude, md.parking_longitude,
       md.is_relay_on,

       v.id                                          AS v_id,
       v.current_point_type,
       CONVERT(varchar(10), v.next_recharge_date, 120)     AS next_recharge_date,
       CONVERT(varchar(10), v.customer_recharge_date, 120) AS customer_recharge_date,
       CONVERT(varchar(10), v.creation_time, 120)          AS v_creation_time,
       CONVERT(varchar(10), v.last_update_time, 120)       AS v_last_update_time,
       act.activated_at, act.activated_odometer
FROM customer_device cd
LEFT JOIN tbl_last_eventdata        le ON le.fk_device_id = cd.id
LEFT JOIN tbl_last_status_eventdata ls ON ls.fk_device_id = cd.id
LEFT JOIN customer_device_meta_data md ON md.fk_device_id = cd.id
OUTER APPLY (
    -- validity is saved against portal_device_master.device_id by activation/recharge (fitmentService)
    SELECT TOP (1) cv.*
    FROM portal_device_master pdm
    JOIN customer_device_validity cv ON cv.fk_device_id = pdm.device_id
    WHERE pdm.imei = cd.device_imei
    ORDER BY cv.id DESC
) v
OUTER APPLY (
    -- vehicle no. from the device's latest fitment/activation, used when customer_device has none
    SELECT TOP (1) ar.vehicle_no
    FROM portal_device_master pdm
    JOIN device_activation_request ar ON ar.fk_device_id = pdm.device_id
    WHERE pdm.imei = cd.device_imei AND NULLIF(LTRIM(RTRIM(ar.vehicle_no)), '') IS NOT NULL
    ORDER BY ar.id DESC
) fit
${ACTIVATION_APPLY}
${OVERSPEED_APPLY}
-- a device is listed only once it has a recharge date (activated/recharged)
WHERE v.next_recharge_date IS NOT NULL
ORDER BY vehicle_no ASC, cd.id ASC`;

const T = (s) => (s ? s.replace(" ", "T") : null); // "yyyy-mm-dd hh:mm:ss" -> "yyyy-mm-ddThh:mm:ss"
const D = (s) => (s ? `${s}T00:00:00` : null);
const NULL_DATE = "0001-01-01T00:00:00";

/** What is still sent of a device whose plan is over: who it is and its validity, no position or sensors */
const KEEP_WHEN_OVER = new Set([
    "device_id", "user_id", "device_uid", "device_imei", "fk_device_type", "fk_vehicle_type", "vehicle_no", "sim_phone_number", "installation_on",
    "v_id", "current_point_type", "next_recharge_date", "customer_recharge_date", "v_creation_time", "v_last_update_time",
]);

/** Build the payload (everything except the time-relative StatusDuration) */
const buildEntry = (row, nowMs, todayStr) => {
    const planOver = isPlanOver(row.next_recharge_date, todayStr);
    const r = planOver ? hideLive(row, KEEP_WHEN_OVER) : sinceActivation(row, KEEP_WHEN_OVER);
    const deviceId = Number(r.device_id);
    const activity = classify(r, nowMs);
    const lastTime = isoOrNull(r.last_time);
    const statusSince =
        activity === "inactive" ? lastTime : activity === "nodata" ? null : isoOrNull(r.ls_time) || lastTime;
    const has = (flag) => Number(flag) === 1;

    const base = {
        ResultCode: 1,
        ResultMessage: null,
        PlanOver: planOver, // live data is hidden until the device is renewed
        Device: {
            Id: deviceId,
            DeviceUId: r.device_uid || r.device_imei || "",
            DeviceType: numOrNull(r.fk_device_type),
            DeviceTypeMeta: {
                Id: numOrNull(r.fk_device_type),
                Name: DEVICE_TYPE_NAMES[r.fk_device_type] || null,
                Ip: "-",
                Port: "-",
                BleSupport: 0,
                CreationTime: NULL_DATE,
                LastUpdateOn: NULL_DATE,
                parent_id: 0,
                DeviceMakerName: null,
                formatted_DeviceId: null,
                formatted_DeviceName: null,
            },
            DeviceImei: r.device_imei || "",
            InstallationDate: D(r.installation_on) || NULL_DATE,
            NextRechargeDate: D(r.next_recharge_date) || NULL_DATE,
            BLESupport: 0,
            VehicleType: numOrNull(r.fk_vehicle_type),
            VehicleNo: r.vehicle_no || null,
            SimPhoneNumber: r.sim_phone_number || null,
            Is_magnet: 0,
            UserId: r.user_id || null,
        },
        Eventdata: lastTime
            ? {
                  Timestamp: T(lastTime),
                  GpsStatus: num(r.gps_status),
                  Latitude: num(r.latitude),
                  Longitude: num(r.longitude),
                  Heading: num(r.heading),
                  Speed: num(r.speed),
                  Location: r.location || null,
                  SatCount: numOrNull(r.sat_count),
                  Altitude: numOrNull(r.altitude),
                  Pdop: numOrNull(r.pdop),
                  Hdop: numOrNull(r.hdop),
                  Vdop: numOrNull(r.vdop),
                  OperatorName: r.operator_name || null,
                  VendorCode: r.vendor_code || null,
                  // digital inputs (di1 = ignition/ACC on most devices) and outputs, as in tbl_last_eventdata
                  DI1: numOrNull(r.di1),
                  DI2: numOrNull(r.di2),
                  DI3: numOrNull(r.di3),
                  DI4: numOrNull(r.di4),
                  DI5: numOrNull(r.di5),
                  DI6: numOrNull(r.di6),
                  DO1: numOrNull(r.do1),
                  DO2: numOrNull(r.do2),
                  DO3: numOrNull(r.do3),
                  DO4: numOrNull(r.do4),
                  DO5: numOrNull(r.do5),
                  DO6: numOrNull(r.do6),
                  // analog inputs
                  AL1: numOrNull(r.al1),
                  AL2: numOrNull(r.al2),
                  AL3: numOrNull(r.al3),
                  AL4: numOrNull(r.al4),
                  Oil: numOrNull(r.oil),
                  Temp1: numOrNull(r.temp_1),
                  Temp2: numOrNull(r.temp_2),
                  Temp3: numOrNull(r.temp_3),
                  Temp4: numOrNull(r.temp_4),
                  EPC: num(r.epc),
                  EPV: num(r.epv),
                  IPV: num(r.ipv),
                  SOS: numOrNull(r.sos),
                  Tamper: numOrNull(r.tampor), // column is spelled "tampor"
                  HarshBraking: numOrNull(r.harsh_b),
                  HarshAcceleration: numOrNull(r.hasrh_a), // column is spelled "hasrh_a"
                  SharpTurn: numOrNull(r.sharp_turn),
                  PacketType: numOrNull(r.packet_type),
                  BitFlag: numOrNull(r.bitflag),
                  StartStopStatus: numOrNull(r.start_stop_status),
                  EnableParking: numOrNull(r.le_enable_parking),
                  Odometer: numOrNull(r.odometer),
                  SoftOdometer: numOrNull(r.soft_odometer),
                  FwVersion: r.fw_version || null,
                  ClientSocket: r.client_socket || null,
                  ServerSocket: r.server_socket || null,
                  DayDistance: num(r.day_distance),
                  GpsTimestamp: T(isoOrNull(r.gps_time) || lastTime),
              }
            : null,
        PointValidity:
            r.v_id !== null && r.v_id !== undefined
                ? {
                      Id: Number(r.v_id),
                      DeviceId: deviceId,
                      CurrentPointType: num(r.current_point_type),
                      NextRechargeDue: D(r.next_recharge_date),
                      CustomerRechargeDue: D(r.customer_recharge_date),
                      CreationTime: D(r.v_creation_time) || NULL_DATE,
                      LastUpdateOn: D(r.v_last_update_time) || NULL_DATE,
                      Days: daysUntil(r.next_recharge_date, todayStr),
                  }
                : null,
        Peripherial: {
            ACC: has(r.is_ignition_enable) ? num(r.di1) : null,
            Door: has(r.is_door_enable) ? num(r.di3) : null,
            AC: has(r.is_ac_enable) ? num(r.di2) : null,
            Temp: has(r.is_temp_enable) ? num(r.temp_1) : null,
            Fuel: null,
            OverSpeedLimit: numOrNull(r.overspeed_limit) || null,
            Parking: {
                Status: num(r.enable_parking),
                Latitude: num(r.parking_latitude),
                Longitude: num(r.parking_longitude),
            },
            Relay: numOrNull(r.is_relay_on),
        },
        ActivationDate: null,
        NextRechargeDue: D(r.next_recharge_date),
        EngineStatus: T(isoOrNull(r.engine_time)),
        Battery: lastTime ? batteryInfo(r.ipv, r.epc) : null,
        StatusDuration: null, // filled at read time (changes every second)
        StatusSince: T(statusSince),
        ActivityStatus: activity,
        EngineDuration: null,
        Status: num(r.ls_status),
        SubStatus: 0,
        totaldistance: num(r.soft_odometer ?? r.odometer),
    };

    const { speed } = ignitionAndSpeed(r);
    return {
        listJson: null, // see listRow
        deviceId,
        userId: r.user_id ? normId(r.user_id) : null,
        base,
        hash: `${JSON.stringify(base)}|${speed}`, // speed is used in "Running .. km/h"
        activity,
        speed,
        statusLabel: STATUS_LABELS[activity] || null,
        statusSince,
    };
};

/** JSON of only what the live tracking list and map card show (about a quarter of the full payload), made once per change. */
const listRow = (entry) => {
    if (entry.listJson) return entry.listJson;
    const { base } = entry;
    const { Id, DeviceImei, DeviceUId, VehicleNo, UserId } = base.Device;
    const e = base.Eventdata;
    entry.listJson = JSON.stringify({
        PlanOver: base.PlanOver,
        Device: { Id, DeviceImei, DeviceUId, VehicleNo, UserId },
        Eventdata: e && {
            Timestamp: e.Timestamp, GpsTimestamp: e.GpsTimestamp, GpsStatus: e.GpsStatus, Latitude: e.Latitude, Longitude: e.Longitude,
            Heading: e.Heading, Speed: e.Speed, Location: e.Location, EPC: e.EPC, EPV: e.EPV, DayDistance: e.DayDistance, SOS: e.SOS, Tamper: e.Tamper,
        },
        Peripherial: { ACC: base.Peripherial.ACC, AC: base.Peripherial.AC, OverSpeedLimit: base.Peripherial.OverSpeedLimit },
        ActivityStatus: base.ActivityStatus,
        StatusSince: entry.statusLabel ? base.StatusSince : null, // the screen counts "Stopped since ..." itself
        Battery: base.Battery?.status ?? null,
    });
    return entry.listJson;
};

/** Final payload for a client with a fresh StatusDuration */
const render = (entry, nowMs) => {
    const out = { ...entry.base };
    if (entry.activity === "running") {
        out.StatusDuration = `Running ${entry.speed} km/h`;
    } else if (entry.statusLabel && entry.statusSince) {
        out.StatusDuration = `${entry.statusLabel} ${formatSpan((nowMs - strToMs(entry.statusSince)) / 1000)}`;
    }
    return out;
};

// ---------------------------------------------------------------- polling

const tick = async () => {
    if (running) return;
    running = true;
    try {
        const rows = await sequelize.query(LIVE_SQL, { type: QueryTypes.SELECT });
        const nowStr = getNowIstStr();
        const nowMs = strToMs(nowStr);
        const todayStr = nowStr.slice(0, 10);
        const version = Math.max(Date.now(), currentVersion + 1);

        const seen = new Set();
        for (const [i, r] of rows.entries()) {
            if (i % 500 === 499) await new Promise(setImmediate); // let other requests run in between
            const next = buildEntry(r, nowMs, todayStr);
            seen.add(next.deviceId);
            const prev = cache.get(next.deviceId);
            if (prev && prev.hash === next.hash) continue;
            next.version = version;
            cache.set(next.deviceId, next);
            // Moved to another user: the old one has to be told that it is gone
            if (prev && prev.userId !== next.userId) removed.set(next.deviceId, { userId: prev.userId, version });
            else if (!prev) removed.delete(next.deviceId);
        }

        for (const [id, entry] of cache) {
            if (!seen.has(id)) {
                cache.delete(id);
                removed.set(id, { userId: entry.userId, version });
            }
        }
        for (const [id, t] of removed) {
            if (version - t.version > TOMBSTONE_TTL_MS) removed.delete(id);
        }

        currentVersion = version;
        lastTickAt = nowStr;

        for (const fn of tickListeners) {
            try {
                fn();
            } catch (e) {
                console.error("live tick listener error:", e.message);
            }
        }
    } catch (err) {
        console.error("live data poll error:", err.message);
    } finally {
        running = false;
        readyResolve();
    }
};

const loop = async () => {
    await tick();
    timer = setTimeout(loop, INTERVAL_MS);
};

export const startLiveDataPoller = () => {
    if (timer) return;
    console.log(`✅ Live data poller started (every ${INTERVAL_MS / 1000}s)`);
    loop();
};

export const stopLiveDataPoller = () => {
    clearTimeout(timer);
    timer = null;
};

// ---------------------------------------------------------------- read API

/** userIds: array of allowed CentralUserIds, or null for everything */
export const makeScopeFilter = (userIds) => {
    if (!userIds) return () => true;
    const allowed = new Set(userIds.map(normId));
    return (entry) => !!entry.userId && allowed.has(entry.userId);
};

/** Every device in scope: the complete payload, without anything left out. */
export const getLiveData = async ({ userIds = null } = {}) => {
    await ready;
    const nowMs = strToMs(getNowIstStr());
    const devices = [...cache.values()].filter(makeScopeFilter(userIds)).map((entry) => render(entry, nowMs));
    return { updated_at: lastTickAt, interval_seconds: INTERVAL_MS / 1000, devices };
};

/**
 * Rows for the live list, as JSON strings: all of them, or only those changed after `since` (a version returned earlier).
 * If `since` is too old / from before a restart, all rows are returned (full: true).
 * A client applies `removed` (device ids) first, then `rows`.
 */
export const getLiveChanges = async ({ userIds = null, since = null } = {}) => {
    await ready;
    const inScope = makeScopeFilter(userIds);
    const sinceNum = Number(since);
    // Removed devices are remembered for TOMBSTONE_TTL_MS, so a delta is only
    // trustworthy inside that window and within this server process.
    const full =
        !since ||
        !Number.isFinite(sinceNum) ||
        sinceNum < BOOT_TIME ||
        currentVersion - sinceNum > TOMBSTONE_TTL_MS;

    const rows = [];
    for (const entry of cache.values()) {
        if (inScope(entry) && (full || entry.version > sinceNum)) rows.push(listRow(entry));
    }

    const removedIds = full
        ? []
        : [...removed.entries()]
              .filter(([, t]) => t.version > sinceNum && inScope(t))
              .map(([id]) => id);

    return { full, version: currentVersion, updated_at: lastTickAt, interval_seconds: INTERVAL_MS / 1000, rows, removed: removedIds };
};

/**
 * Dashboard counts from the same cache as Live Tracking, so both screens always agree.
 * Every device has exactly one status; expired / expiring (next 30 days) are counted separately
 * from the recharge date. Null until the first refresh has succeeded.
 */
export const getLiveSummary = async (userIds) => {
    await ready;
    if (!lastTickAt) return null;
    const inScope = makeScopeFilter(userIds);
    const summary = { total: 0, running: 0, idle: 0, stop: 0, inactive: 0, nodata: 0, expiring: 0, expired: 0 };
    for (const entry of cache.values()) {
        if (!inScope(entry)) continue;
        summary.total++;
        summary[entry.activity]++;
        const days = entry.base.PointValidity?.Days;
        if (days == null) continue;
        if (days < 0) summary.expired++;
        else if (days <= 30) summary.expiring++;
    }
    return summary;
};

/** Run `fn` after every successful refresh. Returns an unsubscribe function. */
export const onLiveTick = (fn) => {
    tickListeners.add(fn);
    return () => tickListeners.delete(fn);
};

export const LIVE_INTERVAL_MS = INTERVAL_MS;
