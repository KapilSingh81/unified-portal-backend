import { Op, QueryTypes, literal } from "sequelize";
import { sequelize } from "../config/db.config.js";
import { customerDeviceModel } from "../models/customerDeviceModel.js";
import { tableEventDataLogModel } from "../models/tableEventDataLogModel.js";
import { userModel } from "../models/userModel.js";
import ResponseService from "../utils/httpService.js";
import { addDays, GRACE_DAYS, hideLive, isPlanOver, VALID_TILL_SQL } from "../utils/devicePlan.js";
import { computeOverspeed, getOverspeedLimits, OVERSPEED_APPLY } from "../utils/overspeed.js";
import { fillVehicleNames } from "../utils/vehicleName.js";
import { ACTIVATION_APPLY, getDataStarts, later, sinceActivation } from "../utils/activationStart.js";
import { fmt, formatDuration, getActor, getDistance, getSubtreeIds, toMs } from "../utils/helper.js";
import { parseCommon } from "./commonController.js";
import {
    DURATION_STATUS,
    INACTIVE_GAP_SECONDS,
    computeDurations,
    getNowIstStr,
    isValidCoord,
} from "./durationController.js";
import { computeIdle } from "./idleController.js";
import { computeTrips } from "./tripController.js";

export const resolveScopeUserIds = async (req, requestedUserId = null, requestedCompanyId = null) => {
    const actor = await getActor(req.userId);
    if (!actor) return null;

    const roleName = (actor.user.role?.name || "").trim().toLowerCase();
    const isAdmin = actor.isAdmin || ["admin", "super admin", "superadmin"].includes(roleName);
    const isSuperAdmin = roleName === "super admin" || roleName === "superadmin";

    if (requestedUserId) {
        if (isAdmin) return { actor, isAdmin, isSuperAdmin, userIds: [requestedUserId] };
        const subtree = await getSubtreeIds(req.userId);
        const allowed = [String(req.userId), ...subtree.map((id) => String(id))];
        const matched = allowed.find((id) => id.toLowerCase() === String(requestedUserId).toLowerCase());
        return matched ? { actor, isAdmin, isSuperAdmin, userIds: [matched] } : null;
    }

    if (!isAdmin) {
        return { actor, isAdmin, isSuperAdmin, userIds: [req.userId] };
    }

    const companyFilter = isSuperAdmin && requestedCompanyId ? requestedCompanyId : (!isSuperAdmin ? actor.user.company_id : null);
    if (companyFilter) {
        const users = await userModel.findAll({
            where: { company_id: companyFilter, is_deleted: false },
            attributes: ["id"],
            raw: true,
        });
        return { actor, isAdmin, isSuperAdmin, userIds: users.map((u) => u.id) };
    }

    return { actor, isAdmin, isSuperAdmin, userIds: null }; // SuperAdmin all users
};

const classifyLiveStatus = (row, nowStr) => {
    if (!row?.last_time || !isValidCoord(row)) return "nodata";
    const gapSeconds = (toMs(nowStr) - toMs(row.last_time)) / 1000;
    if (gapSeconds > INACTIVE_GAP_SECONDS) return "inactive";
    if (Number(row.di1) === 1 && Number(row.speed) > 0) return "running";
    if (Number(row.di1) === 1) return "idle";
    return "stop";
};

const computeStoppages = (points) => {
    const stoppages = [];
    let seg = null;

    const closeStop = (s, endTime) => {
        const seconds = (toMs(endTime) - toMs(s.start.time)) / 1000;
        if (seconds <= 0) return;
        const coord = s.coord;
        stoppages.push({
            from_time: s.start.time,
            to_time: endTime,
            duration: formatDuration(seconds),
            duration_seconds: Math.round(seconds),
            latitude: coord ? Number(coord.latitude) : null,
            longitude: coord ? Number(coord.longitude) : null,
            location: s.start.location || coord?.location || null,
        });
    };

    for (let i = 0; i < points.length; i++) {
        const p = points[i];
        const prev = i > 0 ? points[i - 1] : null;
        const gap = prev ? (toMs(p.time) - toMs(prev.time)) / 1000 : 0;

        if (gap > INACTIVE_GAP_SECONDS && seg) {
            closeStop(seg, prev.time);
            seg = null;
        }

        const isStopped = Number(p.di1) !== 1;
        if (isStopped) {
            if (!seg) {
                seg = { start: p, last: p, coord: isValidCoord(p) ? p : null };
            } else {
                seg.last = p;
                if (!seg.coord && isValidCoord(p)) seg.coord = p;
            }
        } else if (seg) {
            closeStop(seg, p.time);
            seg = null;
        }
    }
    if (seg) closeStop(seg, seg.last.time);
    return stoppages;
};

const KEEP_WHEN_OVER = new Set(["device_id", "vehicle_no", "device_imei", "device_uid", "fk_vehicle_type", "user_id"]);

/**
 * GET /api/tracking/vehicles
 * Clean live tracking list using customer_device + tbl_last_eventdata + customer_device_meta_data
 */
export const getLiveVehicles = async (req, res) => {
    try {
        const scope = await resolveScopeUserIds(req, req.query.userId || null, req.query.companyId || null);
        if (!scope) return ResponseService.forbidden(res, "Access denied");
        if (scope.userIds && !scope.userIds.length) {
            return ResponseService.success(res, "Success", { vehicles: [], updated_at: getNowIstStr() });
        }

        const whereClause = scope.userIds ? "WHERE cd.CentralUserId IN (:userIds)" : "";
        const replacements = scope.userIds ? { userIds: scope.userIds } : {};

        const rows = await sequelize.query(
            `SELECT cd.id AS device_id,
                    COALESCE(NULLIF(LTRIM(RTRIM(cd.vehicle_no)), ''), fit.vehicle_no) AS vehicle_no,
                    cd.device_imei,
                    cd.device_uid,
                    cd.fk_vehicle_type,
                    cd.CentralUserId AS user_id,
                    le.latitude,
                    le.longitude,
                    le.location,
                    le.speed,
                    le.heading,
                    le.di1,
                    le.di2,
                    le.gps_status,
                    le.epc,
                    le.epv,
                    le.ipv,
                    le.sos,
                    le.tampor,
                    le.soft_odometer,
                    le.odometer,
                    le.day_distance,
                    CONVERT(varchar(19), le.time_stamp, 120) AS last_time,
                    CONVERT(varchar(19), le.gps_time_stamp, 120) AS gps_time,
                    md.is_ac_enable,
                    md.is_door_enable,
                    os.overspeed_limit,
                    ${VALID_TILL_SQL} AS valid_till,
                    act.activated_at, act.activated_odometer
             FROM customer_device cd
             LEFT JOIN tbl_last_eventdata le ON cd.id = le.fk_device_id
             LEFT JOIN customer_device_meta_data md ON cd.id = md.fk_device_id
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
             ${whereClause}
             ORDER BY vehicle_no ASC, cd.id ASC`,
            { replacements, type: QueryTypes.SELECT }
        );

        const nowStr = getNowIstStr();
        const vehicles = rows.map((row) => {
            // Plan over: the vehicle stays in the list (reports and history use it) without its live data
            const planOver = isPlanOver(row.valid_till, nowStr.slice(0, 10));
            const r = planOver ? hideLive(row, KEEP_WHEN_OVER) : sinceActivation(row, KEEP_WHEN_OVER);
            const status = classifyLiveStatus(r, nowStr);
            const hasLocation = isValidCoord(r);
            return {
                device_id: Number(r.device_id),
                vehicle_no: r.vehicle_no || `Device-${r.device_id}`,
                imei: r.device_imei || "",
                uid: r.device_uid || "",
                vehicle_type: r.fk_vehicle_type ?? null,
                user_id: r.user_id,
                status,
                plan_over: planOver,
                has_location: hasLocation,
                latitude: hasLocation ? Number(r.latitude) : null,
                longitude: hasLocation ? Number(r.longitude) : null,
                location: r.location || null,
                speed: Number(r.speed || 0),
                heading: Number(r.heading || 0),
                ignition: Number(r.di1) === 1,
                di1: r.di1 !== null && r.di1 !== undefined ? Number(r.di1) : 0,
                ac: r.is_ac_enable ? Number(r.di2) === 1 : null,
                gps_status: Number(r.gps_status) === 1,
                power: !!r.epc,
                epv: r.epv !== null && r.epv !== undefined ? Number(r.epv) : null,
                ipv: r.ipv !== null && r.ipv !== undefined ? Number(r.ipv) : null,
                sos: Number(r.sos) === 1,
                tamper: Number(r.tampor) === 1,
                odometer: Number(r.soft_odometer ?? r.odometer ?? 0),
                day_distance_km: r.day_distance !== null && r.day_distance !== undefined ? Number(r.day_distance) : 0,
                overspeed_limit: r.overspeed_limit ? Number(r.overspeed_limit) : null,
                last_time: r.last_time || null,
                gps_time: r.gps_time || r.last_time || null,
            };
        });

        return ResponseService.success(res, "Success", { vehicles, updated_at: nowStr });
    } catch (err) {
        console.error("getLiveVehicles error:", err);
        return ResponseService.error(res, err.message);
    }
};

/**
 * GET /api/tracking/vehicle/:deviceId/summary
 * Returns today's exact distance computed via computeDurations (matches Distance & Duration Reports)
 */
export const getLiveVehicleSummary = async (req, res) => {
    try {
        const deviceId = Number(req.params.deviceId);
        if (!Number.isInteger(deviceId) || deviceId <= 0) {
            return ResponseService.badRequest(res, "Valid deviceId is required");
        }

        const scope = await resolveScopeUserIds(req, req.query.userId || null, null);
        if (!scope) return ResponseService.forbidden(res, "Access denied");

        const where = { id: deviceId };
        if (scope.userIds) where.CentralUserId = { [Op.in]: scope.userIds };
        const device = await customerDeviceModel.findOne({ where, attributes: ["id", "vehicle_no"], raw: true });
        if (!device) return ResponseService.notFound(res, "Device not found");
        await fillVehicleNames([device]);

        const nowStr = getNowIstStr();
        const today = nowStr.slice(0, 10);
        const startOf = await getDataStarts([deviceId]);
        const fromStr = later(`${today} 00:00:00`, startOf(deviceId));
        const toStr = `${today} 23:59:59`;

        const points = await tableEventDataLogModel.findAll({
            attributes: [
                "latitude",
                "longitude",
                "speed",
                "di1",
                [literal("CONVERT(varchar(19), time_stamp, 120)"), "time"],
            ],
            where: {
                fk_device_id: deviceId,
                time_stamp: {
                    [Op.gte]: literal(`CONVERT(datetime, '${fromStr}.000', 121)`),
                    [Op.lte]: literal(`CONVERT(datetime, '${toStr}.997', 121)`),
                },
            },
            order: [["time_stamp", "ASC"]],
            raw: true,
        });

        const { totals, totalDistanceKm } = computeDurations(points, { fromStr, toStr, nowStr });

        return ResponseService.success(res, "Success", {
            device_id: deviceId,
            vehicle_no: device.vehicle_no,
            day_distance_km: fmt(totalDistanceKm),
            running_duration: formatDuration(totals[DURATION_STATUS.RUNNING]),
            idle_duration: formatDuration(totals[DURATION_STATUS.IDLE]),
            stop_duration: formatDuration(totals[DURATION_STATUS.STOP]),
            inactive_duration: formatDuration(totals[DURATION_STATUS.INACTIVE]),
        });
    } catch (err) {
        console.error("getLiveVehicleSummary error:", err);
        return ResponseService.error(res, err.message);
    }
};

/**
 * GET /api/tracking/alerts
 * Live active alerts (SOS / Tamper / Overspeed) from tbl_last_eventdata
 */
export const getLiveAlerts = async (req, res) => {
    try {
        const scope = await resolveScopeUserIds(req, req.query.userId || null, req.query.companyId || null);
        if (!scope) return ResponseService.forbidden(res, "Access denied");
        if (scope.userIds && !scope.userIds.length) {
            return ResponseService.success(res, "Success", []);
        }

        const filters = [
            "(le.sos = 1 OR le.tampor = 1 OR (os.overspeed_limit > 0 AND le.speed > os.overspeed_limit))",
            `ISNULL(${VALID_TILL_SQL}, '9999-12-31') >= :planLimit`, // no live alerts once the plan is over
        ];
        filters.push("CONVERT(varchar(19), le.time_stamp, 120) >= act.activated_at"); // nothing from before the activation
        const replacements = { planLimit: addDays(getNowIstStr().slice(0, 10), -GRACE_DAYS) };
        if (scope.userIds) {
            filters.push("cd.CentralUserId IN (:userIds)");
            replacements.userIds = scope.userIds;
        }

        const rows = await sequelize.query(
            `SELECT TOP (50) cd.id, cd.id AS device_id, cd.vehicle_no,
                    le.latitude, le.longitude, le.location, le.speed,
                    le.sos, le.tampor, os.overspeed_limit,
                    CONVERT(varchar(19), le.time_stamp, 120) AS time
             FROM customer_device cd
             INNER JOIN tbl_last_eventdata le ON cd.id = le.fk_device_id
             ${ACTIVATION_APPLY}
             ${OVERSPEED_APPLY}
             WHERE ${filters.join(" AND ")}
             ORDER BY le.time_stamp DESC`,
            { replacements, type: QueryTypes.SELECT }
        );

        await fillVehicleNames(rows);
        const alerts = rows.map((r) => {
            let alertType = "Overspeed";
            if (Number(r.sos) === 1) alertType = "SOS Panic Alert";
            else if (Number(r.tampor) === 1) alertType = "Tamper Alert";
            else if (r.overspeed_limit) alertType = `Overspeed (${r.speed} km/h, limit ${r.overspeed_limit})`;

            return {
                device_id: Number(r.device_id),
                vehicle_no: r.vehicle_no,
                alert_type: alertType,
                latitude: isValidCoord(r) ? Number(r.latitude) : null,
                longitude: isValidCoord(r) ? Number(r.longitude) : null,
                location: r.location || null,
                time: r.time,
            };
        });

        return ResponseService.success(res, "Success", alerts);
    } catch (err) {
        console.error("getLiveAlerts error:", err);
        return ResponseService.error(res, err.message);
    }
};

/**
 * POST /api/tracking/history
 * Single clean history endpoint powered directly by computeDurations & computeTrips
 * so distance, trips, durations, and stoppages match all Reports 100%.
 */
export const getHistoryPlayback = async (req, res) => {
    try {
        const scope = await resolveScopeUserIds(req, req.body.userId || null, null);
        if (!scope) return ResponseService.forbidden(res, "Access denied");

        const targetUserId = req.body.userId || req.userId;
        const common = parseCommon({
            userId: targetUserId,
            fromDate: req.body.fromDate ?? req.body.FromTime,
            toDate: req.body.toDate ?? req.body.ToTime,
        });
        if (common.error) return ResponseService.error(res, ...common.error);
        const { fromStr, toStr } = common;

        const deviceId = Number(req.body.deviceId);
        if (!Number.isInteger(deviceId) || deviceId <= 0) {
            return ResponseService.badRequest(res, "Valid deviceId is required");
        }

        const deviceWhere = { id: deviceId };
        if (scope.userIds) deviceWhere.CentralUserId = { [Op.in]: scope.userIds };
        const device = await customerDeviceModel.findOne({
            where: deviceWhere,
            attributes: ["id", "vehicle_no", "device_imei"],
            raw: true,
        });
        if (!device) return ResponseService.notFound(res, "No device found");
        await fillVehicleNames([device]);

        const startStr = later(fromStr, (await getDataStarts([deviceId]))(deviceId)); // no data from before the activation
        const rows = await tableEventDataLogModel.findAll({
            attributes: [
                "latitude",
                "longitude",
                "location",
                "speed",
                "heading",
                "di1",
                "gps_status",
                "epc",
                [literal("CONVERT(varchar(19), time_stamp, 120)"), "time"],
            ],
            where: {
                fk_device_id: deviceId,
                time_stamp: {
                    [Op.gte]: literal(`CONVERT(datetime, '${startStr}.000', 121)`),
                    [Op.lte]: literal(`CONVERT(datetime, '${toStr}.997', 121)`),
                },
            },
            order: [["time_stamp", "ASC"]],
            raw: true,
        });

        // 1. Exact report calculations (100% consistent with Duration, Distance, Idle & Trip Reports)
        const { totals, totalDistanceKm } = computeDurations(rows, { fromStr: startStr, toStr });
        const tripResult = computeTrips(rows, 0, { offset: 0, limit: 1000 });
        const stoppages = computeStoppages(rows);
        const idleResult = computeIdle(rows, 0, { offset: 0, limit: 1000 });

        const overspeedLimit = (await getOverspeedLimits([deviceId]))(deviceId);
        const overspeed = computeOverspeed(rows, overspeedLimit, 0, { offset: 0, limit: 1000 });

        const trips = tripResult.events.map((t) => {
            const sec = Math.max(1, (toMs(t.to_time) - toMs(t.from_time)) / 1000);
            const avgSpeed = Number((Number(t.distance_km) / (sec / 3600)).toFixed(1));
            return {
                ...t,
                avg_speed: Number.isFinite(avgSpeed) ? avgSpeed : 0,
            };
        });

        // Enrich trip & idle start/end locations from fetched rows
        const locByTime = new Map();
        for (const r of rows) {
            if (r.location && !locByTime.has(r.time)) locByTime.set(r.time, r.location);
        }
        for (const t of trips) {
            t.start_location = locByTime.get(t.from_time) ?? null;
            t.end_location = locByTime.get(t.to_time) ?? null;
        }

        // Combined chronological Stoppage + Idle + Overspeed events for the History Events tab
        const events = [
            ...stoppages.map((s, idx) => ({
                type: "stoppage",
                label: `Stoppage ${idx + 1}`,
                from_time: s.from_time,
                to_time: s.to_time,
                duration: s.duration,
                duration_seconds: s.duration_seconds,
                latitude: s.latitude,
                longitude: s.longitude,
                location: s.location || locByTime.get(s.from_time) || null,
            })),
            ...idleResult.events.map((ev, idx) => {
                const sec = Math.max(0, Math.round((toMs(ev.to_time) - toMs(ev.from_time)) / 1000));
                return {
                    type: "idle",
                    label: `Idle ${idx + 1}`,
                    from_time: ev.from_time,
                    to_time: ev.to_time,
                    duration: ev.duration,
                    duration_seconds: sec,
                    latitude: ev.latitude !== null && ev.latitude !== undefined ? Number(ev.latitude) : null,
                    longitude: ev.longitude !== null && ev.longitude !== undefined ? Number(ev.longitude) : null,
                    location: locByTime.get(ev.from_time) || null,
                };
            }),
            ...overspeed.events.map((ev, idx) => ({
                type: "overspeed",
                label: `Overspeed ${idx + 1} (max ${ev.max_speed} km/h)`,
                from_time: ev.from_time,
                to_time: ev.to_time,
                duration: ev.duration,
                duration_seconds: Math.round((toMs(ev.to_time) - toMs(ev.from_time)) / 1000),
                latitude: ev.start_latitude,
                longitude: ev.start_longitude,
                location: locByTime.get(ev.from_time) || null,
            })),
        ].sort((a, b) => toMs(a.from_time) - toMs(b.from_time));

        // 2. Valid coordinate points for map polyline, playback & Data Points table
        let prevPt = null;
        let cumKm = 0;
        const positions = rows
            .filter((r) => isValidCoord(r))
            .map((r) => {
                const lat = Number(r.latitude);
                const lon = Number(r.longitude);
                const stepKm = prevPt ? getDistance(prevPt.latitude, prevPt.longitude, lat, lon) : 0;
                cumKm += stepKm;
                prevPt = { latitude: lat, longitude: lon };
                return {
                    time: r.time,
                    latitude: lat,
                    longitude: lon,
                    speed: Number(r.speed || 0),
                    heading: Number(r.heading || 0),
                    di1: Number(r.di1 || 0),
                    gps_status: Number(r.gps_status) === 1,
                    epc: !!r.epc,
                    distance_km: Number(stepKm.toFixed(2)),
                    cumulative_km: Number(cumKm.toFixed(2)),
                    location: r.location || null,
                };
            });

        const topSpeed = positions.reduce((m, p) => Math.max(m, p.speed), 0);
        const runningSec = totals[DURATION_STATUS.RUNNING];
        const avgSpeed = runningSec > 0 ? Number((totalDistanceKm / (runningSec / 3600)).toFixed(1)) : 0;

        return ResponseService.success(res, "Success", {
            from: fromStr,
            to: toStr,
            device: {
                device_id: Number(device.id),
                vehicle_no: device.vehicle_no,
                imei: device.device_imei,
                overspeed_limit: overspeedLimit,
            },
            summary: {
                total_distance_km: fmt(totalDistanceKm),
                trip_distance_km: fmt(tripResult.totalKm),
                top_speed: topSpeed,
                avg_speed: Number.isFinite(avgSpeed) ? avgSpeed : 0,
                running_duration: formatDuration(totals[DURATION_STATUS.RUNNING]),
                idle_duration: formatDuration(totals[DURATION_STATUS.IDLE]),
                stop_duration: formatDuration(totals[DURATION_STATUS.STOP]),
                inactive_duration: formatDuration(totals[DURATION_STATUS.INACTIVE]),
                total_trips: tripResult.count,
                total_stoppages: stoppages.length,
                total_events: events.length,
                total_points: positions.length,
            },
            positions,
            trips,
            stoppages,
            events,
        });
    } catch (err) {
        console.error("getHistoryPlayback error:", err);
        return ResponseService.error(res, err.message);
    }
};
