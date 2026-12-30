import { Op, literal } from "sequelize";
import ResponseService from "../utils/httpService.js";
import { fillVehicleNames } from "../utils/vehicleName.js";
import { computeOverspeed, getOverspeedLimits } from "../utils/overspeed.js";
import { tableEventDataLogModel } from "../models/tableEventDataLogModel.js";
import { customerDeviceModel } from "../models/customerDeviceModel.js";
import { formatDuration } from "../utils/helper.js";
import { buildPaginationMeta, getPagination } from "../utils/paginationService.js";
import { fetchPointsByDevice, parseCommon, parseDeviceIds } from "./commonController.js";
import { resolveScopeUserIds } from "./trackingController.js";

/** Checks the body and that the caller may see this user's vehicles. Returns { error: [response method, message] } or the parsed values. */
const parseRequest = async (req) => {
    const common = parseCommon(req.body);
    if (common.error) return { error: ["badRequest", common.error[0]] };
    const ids = parseDeviceIds(req.body.deviceId);
    if (ids === null) return { error: ["badRequest", "Invalid deviceId"] };
    const scope = await resolveScopeUserIds(req, common.userId);
    if (!scope) return { error: ["forbidden", "Access denied"] };
    return { ...common, ids };
};

/* =========================================================
   1) SUMMARY: all selected devices, no child data
   ========================================================= */
export const overspeedReportController = async (req, res) => {
    try {
        const parsed = await parseRequest(req);
        if (parsed.error) return ResponseService[parsed.error[0]](res, parsed.error[1]);
        const { userId, fromStr, toStr, minMinutes, minSeconds, ids } = parsed;

        const devices = await customerDeviceModel.findAll({
            attributes: ["id", "vehicle_no"],
            where: { CentralUserId: userId, ...(ids.length && { id: { [Op.in]: ids } }) },
            raw: true,
        });
        if (!devices.length) return ResponseService.notFound(res, "No device found");
        await fillVehicleNames(devices);

        const limitOf = await getOverspeedLimits(devices.map((d) => Number(d.id)));
        const limited = devices.filter((d) => limitOf(d.id));
        const pointsByDevice = limited.length
            ? await fetchPointsByDevice(limited.map((d) => Number(d.id)), fromStr, toStr, false)
            : {};

        const summary = [];
        for (const d of limited) {
            const limit = limitOf(d.id);
            const { count, totalSeconds, maxSpeed } = computeOverspeed(pointsByDevice[Number(d.id)] ?? [], limit, minSeconds);
            if (!count) continue;
            summary.push({
                device_id: Number(d.id),
                vehicle_no: d.vehicle_no,
                overspeed_limit: limit,
                total_overspeed_count: count,
                total_overspeed_duration: formatDuration(totalSeconds),
                max_speed: maxSpeed,
            });
        }

        return ResponseService.success(res, "Success", {
            from: fromStr,
            to: toStr,
            time_duration_minutes: minMinutes,
            devices: summary,
            // these can never show an overspeed until a limit is saved in Vehicle Master
            vehicles_without_limit: devices.filter((d) => !limitOf(d.id)).map((d) => d.vehicle_no),
        });
    } catch (err) {
        console.error("overspeedReportController error:", err);
        return ResponseService.error(res, err.message);
    }
};

/* =========================================================
   2) DETAIL: one device, paginated overspeed events (on row click)
   ========================================================= */
export const overspeedDeviceDetailController = async (req, res) => {
    try {
        const parsed = await parseRequest(req);
        if (parsed.error) return ResponseService[parsed.error[0]](res, parsed.error[1]);
        const { userId, fromStr, toStr, minMinutes, minSeconds, ids } = parsed;
        if (ids.length !== 1) return ResponseService.badRequest(res, "Exactly one deviceId is required");

        const { page, limit: pageSize, offset } = getPagination(req.body);

        const device = await customerDeviceModel.findOne({
            attributes: ["id", "vehicle_no"],
            where: { CentralUserId: userId, id: ids[0] },
            raw: true,
        });
        if (!device) return ResponseService.notFound(res, "No device found");
        await fillVehicleNames([device]);

        const deviceId = Number(device.id);
        const speedLimit = (await getOverspeedLimits([deviceId]))(deviceId);
        const points = speedLimit ? (await fetchPointsByDevice([deviceId], fromStr, toStr, false))[deviceId] ?? [] : [];
        const { count, totalSeconds, maxSpeed, events } = computeOverspeed(points, speedLimit, minSeconds, { offset, limit: pageSize });

        // fetch start/end location only for this page's events
        if (events.length) {
            const times = [...new Set(events.flatMap((e) => [e.from_time, e.to_time]))].sort();
            const locRows = await tableEventDataLogModel.findAll({
                attributes: ["location", [literal("CONVERT(varchar(19), time_stamp, 120)"), "time"]],
                where: {
                    fk_device_id: deviceId,
                    time_stamp: {
                        [Op.gte]: literal(`CONVERT(datetime, '${times[0]}.000', 121)`),
                        [Op.lte]: literal(`CONVERT(datetime, '${times.at(-1)}.997', 121)`),
                    },
                    [Op.and]: [literal("CONVERT(varchar(19), time_stamp, 120) IN (:times)")],
                },
                replacements: { times },
                raw: true,
            });
            const locByTime = new Map();
            for (const r of locRows) if (r.location && !locByTime.has(r.time)) locByTime.set(r.time, r.location);
            for (const e of events) {
                e.start_location = locByTime.get(e.from_time) ?? null;
                e.end_location = locByTime.get(e.to_time) ?? null;
            }
        }

        return ResponseService.success(res, "Success", {
            from: fromStr,
            to: toStr,
            time_duration_minutes: minMinutes,
            device_id: deviceId,
            vehicle_no: device.vehicle_no,
            overspeed_limit: speedLimit,
            total_overspeed_count: count,
            total_overspeed_duration: formatDuration(totalSeconds),
            max_speed: maxSpeed,
            pagination: buildPaginationMeta({ page, limit: pageSize, total: count }),
            overspeed: events,
        });
    } catch (err) {
        console.error("overspeedDeviceDetailController error:", err);
        return ResponseService.error(res, err.message);
    }
};
