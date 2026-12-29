import { Op } from "sequelize";
import ResponseService from "../utils/httpService.js";
import { fillVehicleNames } from "../utils/vehicleName.js";
import { getDataStarts, later } from "../utils/activationStart.js";
import { customerDeviceModel } from "../models/customerDeviceModel.js";
import { formatDuration, fmt } from "../utils/helper.js";
import { paginateArray } from "../utils/paginationService.js";
import { fetchPointsByDevice, parseCommon, parseDeviceIds } from "./commonController.js";
import { DURATION_STATUS, computeDurations } from "./durationController.js";

const parseRequestRange = (body) => {
    const fromRaw = body.FromTime ?? body.fromTime ?? body.fromDate;
    const toRaw = body.ToTime ?? body.toTime ?? body.toDate;
    if (!body.userId) return { error: ["userId is required", 400] };
    if (!fromRaw || !toRaw) return { error: ["FromTime and ToTime are required", 400] };
    return parseCommon({ userId: body.userId, fromDate: fromRaw, toDate: toRaw });
};

const resolveUserDevices = async (userId, rawDeviceId) => {
    const deviceWhere = { CentralUserId: userId };
    const parsedDeviceIds = parseDeviceIds(rawDeviceId);
    if (parsedDeviceIds === null) {
        return { error: ["Invalid deviceId", 400] };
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
        return { error: ["No device found", 404] };
    }
    await fillVehicleNames(devices);
    return { devices };
};

/**
 * Generate a paginated day-wise duration and distance report across selected devices.
 */
export const dayWiseDurationReportController = async (req, res) => {
    try {
        const common = parseRequestRange(req.body);
        if (common.error) return ResponseService.error(res, ...common.error);
        const { userId, fromStr, toStr } = common;

        const deviceResult = await resolveUserDevices(
            userId,
            req.body.deviceId ?? req.body.DeviceId
        );
        if (deviceResult.error) return ResponseService.error(res, ...deviceResult.error);
        const { devices } = deviceResult;

        const pointsByDevice = await fetchPointsByDevice(
            devices.map((d) => Number(d.id)),
            fromStr,
            toStr,
            false
        );

        const startOf = await getDataStarts(devices.map((d) => Number(d.id)));
        const grandTotals = {
            [DURATION_STATUS.RUNNING]: 0,
            [DURATION_STATUS.IDLE]: 0,
            [DURATION_STATUS.STOP]: 0,
            [DURATION_STATUS.INACTIVE]: 0,
        };
        let grandTotalDistanceKm = 0;
        const allDailyRows = [];

        for (const d of devices) {
            const deviceId = Number(d.id);
            const { totals, totalDistanceKm, hasData, daily } = computeDurations(
                pointsByDevice[deviceId] ?? [],
                { fromStr: later(fromStr, startOf(deviceId)), toStr, includeDaily: true }
            );
            if (!hasData) continue;

            for (const key of Object.values(DURATION_STATUS)) {
                grandTotals[key] += totals[key];
            }
            grandTotalDistanceKm += totalDistanceKm;

            for (const dayRow of daily) {
                allDailyRows.push({
                    device_id: deviceId,
                    vehicle_no: d.vehicle_no,
                    ...dayRow,
                });
            }
        }

        allDailyRows.sort((a, b) => a.Date.localeCompare(b.Date) || a.device_id - b.device_id);

        const { items, pagination } = paginateArray(allDailyRows, {
            page: req.body.page ?? req.body.page_num,
            limit: req.body.limit ?? req.body.limit_count,
        });

        return ResponseService.success(res, "Success", {
            from: fromStr,
            to: toStr,
            running_duration: formatDuration(grandTotals[DURATION_STATUS.RUNNING]),
            idle_duration: formatDuration(grandTotals[DURATION_STATUS.IDLE]),
            stop_duration: formatDuration(grandTotals[DURATION_STATUS.STOP]),
            inactive_duration: formatDuration(grandTotals[DURATION_STATUS.INACTIVE]),
            total_distance_km: fmt(grandTotalDistanceKm),
            pagination,
            durations: items,
        });
    } catch (err) {
        console.error("dayWiseDurationReportController error:", err);
        return ResponseService.error(res, err.message);
    }
};
