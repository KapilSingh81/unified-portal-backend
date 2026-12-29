import { Op } from "sequelize";
import ResponseService from "../utils/httpService.js";
import { fillVehicleNames } from "../utils/vehicleName.js";
import { getDataStarts, later } from "../utils/activationStart.js";
import { customerDeviceModel } from "../models/customerDeviceModel.js";
import { formatDuration, fmt, getDistance, toMs } from "../utils/helper.js";
import { paginateArray } from "../utils/paginationService.js";
import { fetchPointsByDevice, parseCommon, parseDeviceIds } from "./commonController.js";

export const INACTIVE_GAP_SECONDS = 60 * 60;
const IST_OFFSET_MS = 5.5 * 60 * 60 * 1000;

export const DURATION_STATUS = Object.freeze({
    RUNNING: "RUNNING",
    IDLE: "IDLE",
    STOP: "STOP",
    INACTIVE: "INACTIVE",
});

const getPointStatus = (p) => {
    if (Number(p.di1) === 1 && Number(p.speed) > 0) return DURATION_STATUS.RUNNING;
    if (Number(p.di1) === 1) return DURATION_STATUS.IDLE;
    return DURATION_STATUS.STOP;
};

export const getNowIstStr = () =>
    new Date(Date.now() + IST_OFFSET_MS).toISOString().slice(0, 19).replace("T", " ");

const nextDayStr = (day) => {
    const d = new Date(`${day}T00:00:00.000Z`);
    d.setUTCDate(d.getUTCDate() + 1);
    return d.toISOString().slice(0, 10);
};

export const isValidCoord = (p) => {
    if (!p || p.latitude === null || p.latitude === undefined || p.longitude === null || p.longitude === undefined) {
        return false;
    }
    const lat = Number(p.latitude);
    const lon = Number(p.longitude);
    return Number.isFinite(lat) && Number.isFinite(lon) && !(lat === 0 && lon === 0);
};

const addSegmentDistance = (prev, curr) => {
    if (!isValidCoord(prev) || !isValidCoord(curr)) return 0;
    return getDistance(Number(prev.latitude), Number(prev.longitude), Number(curr.latitude), Number(curr.longitude));
};

// ---- Status duration summary & day-wise breakdown for one device ----
export const computeDurations = (
    points,
    {
        fromStr,
        toStr,
        inactiveGapSeconds = INACTIVE_GAP_SECONDS,
        includeDaily = false,
        nowStr = getNowIstStr(),
    }
) => {
    const totals = {
        [DURATION_STATUS.RUNNING]: 0,
        [DURATION_STATUS.IDLE]: 0,
        [DURATION_STATUS.STOP]: 0,
        [DURATION_STATUS.INACTIVE]: 0,
    };
    let totalDistanceKm = 0;
    const dailyDistance = {};
    const segments = [];

    // Clamp future end times to current IST so today's partial report doesn't count future hours as INACTIVE
    let effectiveToStr = toStr > nowStr ? (fromStr > nowStr ? fromStr : nowStr) : toStr;
    if (points.length && points[points.length - 1].time > effectiveToStr) {
        effectiveToStr = points[points.length - 1].time;
    }

    const pushSegment = (status, startTime, endTime) => {
        const startMs = toMs(startTime);
        const endMs = toMs(endTime);
        const seconds = (endMs - startMs) / 1000;
        if (seconds <= 0) return;

        totals[status] += seconds;
        if (includeDaily) {
            segments.push({ status, startMs, endMs });
        }
    };

    if (!points.length) {
        pushSegment(DURATION_STATUS.INACTIVE, fromStr, effectiveToStr);
    } else {
        const first = points[0];
        const leadGap = (toMs(first.time) - toMs(fromStr)) / 1000;
        if (leadGap > inactiveGapSeconds) {
            pushSegment(DURATION_STATUS.INACTIVE, fromStr, first.time);
        }

        let segStatus = getPointStatus(first);
        let segStart = first.time;
        let segLast = first;
        let lastValidPoint = isValidCoord(first) ? first : null;

        for (let i = 1; i < points.length; i++) {
            const prev = points[i - 1];
            const curr = points[i];
            const currStatus = getPointStatus(curr);
            const gap = (toMs(curr.time) - toMs(prev.time)) / 1000;

            if (gap > inactiveGapSeconds) {
                pushSegment(segStatus, segStart, prev.time);
                pushSegment(DURATION_STATUS.INACTIVE, prev.time, curr.time);
                segStatus = currStatus;
                segStart = curr.time;
                segLast = curr;
                lastValidPoint = isValidCoord(curr) ? curr : null;
                continue;
            }

            if (isValidCoord(curr)) {
                const moving = Number(curr.di1) === 1 || Number(curr.speed) > 0;
                if (moving && lastValidPoint) {
                    const dist = addSegmentDistance(lastValidPoint, curr);
                    totalDistanceKm += dist;
                    if (includeDaily) {
                        const day = curr.time.slice(0, 10);
                        dailyDistance[day] = (dailyDistance[day] ?? 0) + dist;
                    }
                }
                lastValidPoint = curr;
            }

            if (currStatus === segStatus) {
                segLast = curr;
            } else {
                pushSegment(segStatus, segStart, curr.time);
                segStatus = currStatus;
                segStart = curr.time;
                segLast = curr;
            }
        }

        const trailGap = (toMs(effectiveToStr) - toMs(segLast.time)) / 1000;
        pushSegment(segStatus, segStart, segLast.time);

        if (trailGap > inactiveGapSeconds) {
            pushSegment(DURATION_STATUS.INACTIVE, segLast.time, effectiveToStr);
        }
    }

    const daily = [];
    if (includeDaily && toMs(effectiveToStr) > toMs(fromStr)) {
        const fromDay = fromStr.slice(0, 10);
        const toDay = toStr.slice(0, 10);
        const effectiveToDay = effectiveToStr.slice(0, 10);

        for (let day = fromDay; day <= effectiveToDay; day = nextDayStr(day)) {
            const nextDay = nextDayStr(day);
            const displayFrom = day === fromDay ? fromStr : `${day} 00:00:00`;
            const displayTo = day === toDay ? toStr : `${day} 23:59:59`;
            const calcFromMs = toMs(displayFrom);
            const calcToMs =
                day === effectiveToDay ? toMs(effectiveToStr) : toMs(`${nextDay} 00:00:00`);

            const dayTotals = {
                [DURATION_STATUS.RUNNING]: 0,
                [DURATION_STATUS.IDLE]: 0,
                [DURATION_STATUS.STOP]: 0,
                [DURATION_STATUS.INACTIVE]: 0,
            };

            for (const seg of segments) {
                const startMs = Math.max(seg.startMs, calcFromMs);
                const endMs = Math.min(seg.endMs, calcToMs);
                if (endMs > startMs) {
                    dayTotals[seg.status] += (endMs - startMs) / 1000;
                }
            }

            daily.push({
                Date: displayFrom.replace(" ", "T"),
                ToDate: displayTo.replace(" ", "T"),
                Distance: Number(fmt(dailyDistance[day] ?? 0)),
                running_duration: formatDuration(dayTotals[DURATION_STATUS.RUNNING]),
                idle_duration: formatDuration(dayTotals[DURATION_STATUS.IDLE]),
                stop_duration: formatDuration(dayTotals[DURATION_STATUS.STOP]),
                inactive_duration: formatDuration(dayTotals[DURATION_STATUS.INACTIVE]),
            });
        }
    }

    const hasData =
        totals[DURATION_STATUS.RUNNING] +
            totals[DURATION_STATUS.IDLE] +
            totals[DURATION_STATUS.STOP] +
            totals[DURATION_STATUS.INACTIVE] >
        0;

    return { totals, totalDistanceKm, hasData, daily };
};

const parseRequestRange = (body) => {
    const fromRaw = body.FromTime ?? body.fromTime ?? body.fromDate;
    const toRaw = body.ToTime ?? body.toTime ?? body.toDate;
    if (!body.userId) return { error: ["userId is required", 400] };
    if (!fromRaw || !toRaw) return { error: ["FromTime and ToTime are required", 400] };
    return parseCommon({ userId: body.userId, fromDate: fromRaw, toDate: toRaw });
};

/* =========================================================
   1) SUMMARY: all selected devices, no child data
   ========================================================= */
export const durationReportController = async (req, res) => {
    try {
        const common = parseRequestRange(req.body);
        if (common.error) return ResponseService.error(res, ...common.error);
        const { userId, fromStr, toStr } = common;

        const deviceWhere = { CentralUserId: userId };
        const parsedDeviceIds = parseDeviceIds(req.body.deviceId);
        if (parsedDeviceIds === null) {
            return ResponseService.error(res, "Invalid deviceId", 400);
        }
        if (parsedDeviceIds.length) {
            deviceWhere.id = { [Op.in]: parsedDeviceIds };
        }

        const devices = await customerDeviceModel.findAll({
            attributes: ["id", "vehicle_no"],
            where: deviceWhere,
            raw: true,
        });
        if (!devices.length) {
            return ResponseService.error(res, "No device found", 404);
        }
        await fillVehicleNames(devices);

        const pointsByDevice = await fetchPointsByDevice(
            devices.map((d) => Number(d.id)),
            fromStr,
            toStr,
            false
        );

        const startOf = await getDataStarts(devices.map((d) => Number(d.id)));
        const devicesSummary = [];
        let grandTotalDistanceKm = 0;

        for (const d of devices) {
            const { totals, totalDistanceKm, hasData, daily } = computeDurations(
                pointsByDevice[Number(d.id)] ?? [],
                { fromStr: later(fromStr, startOf(d.id)), toStr, includeDaily: true }
            );
            if (!hasData) continue;

            grandTotalDistanceKm += totalDistanceKm;

            devicesSummary.push({
                device_id: Number(d.id),
                vehicle_no: d.vehicle_no,
                running_duration: formatDuration(totals[DURATION_STATUS.RUNNING]),
                idle_duration: formatDuration(totals[DURATION_STATUS.IDLE]),
                stop_duration: formatDuration(totals[DURATION_STATUS.STOP]),
                inactive_duration: formatDuration(totals[DURATION_STATUS.INACTIVE]),
                total_distance_km: fmt(totalDistanceKm),
                Total: Number(fmt(totalDistanceKm)),
                daily,
            });
        }

        return ResponseService.success(res, "Success", {
            from: fromStr,
            to: toStr,
            total_distance_km: fmt(grandTotalDistanceKm),
            devices: devicesSummary,
        });
    } catch (err) {
        console.error("durationReportController error:", err);
        return ResponseService.error(res, err.message);
    }
};

/* =========================================================
   2) DETAIL: one device, day-wise breakdown (paginated)
   ========================================================= */
export const durationDeviceDetailController = async (req, res) => {
    try {
        const common = parseRequestRange(req.body);
        if (common.error) return ResponseService.error(res, ...common.error);
        const { userId, fromStr, toStr } = common;

        const ids = parseDeviceIds(req.body.deviceId);
        if (ids === null || ids.length !== 1) {
            return ResponseService.error(res, "Exactly one deviceId is required", 400);
        }

        const device = await customerDeviceModel.findOne({
            attributes: ["id", "vehicle_no"],
            where: { CentralUserId: userId, id: ids[0] },
            raw: true,
        });
        if (!device) {
            return ResponseService.error(res, "No device found", 404);
        }
        await fillVehicleNames([device]);

        const deviceId = Number(device.id);
        const pointsByDevice = await fetchPointsByDevice([deviceId], fromStr, toStr, false);

        const startOf = await getDataStarts([deviceId]);
        const { totals, totalDistanceKm, daily } = computeDurations(
            pointsByDevice[deviceId] ?? [],
            { fromStr: later(fromStr, startOf(deviceId)), toStr, includeDaily: true }
        );

        const { items, pagination } = paginateArray(daily, req.body);

        return ResponseService.success(res, "Success", {
            from: fromStr,
            to: toStr,
            device_id: deviceId,
            vehicle_no: device.vehicle_no,
            running_duration: formatDuration(totals[DURATION_STATUS.RUNNING]),
            idle_duration: formatDuration(totals[DURATION_STATUS.IDLE]),
            stop_duration: formatDuration(totals[DURATION_STATUS.STOP]),
            inactive_duration: formatDuration(totals[DURATION_STATUS.INACTIVE]),
            total_distance_km: fmt(totalDistanceKm),
            pagination,
            durations: items,
        });
    } catch (err) {
        console.error("durationDeviceDetailController error:", err);
        return ResponseService.error(res, err.message);
    }
};
