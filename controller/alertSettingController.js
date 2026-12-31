import ResponseService from "../utils/httpService.js";
import { getActor } from "../utils/helper.js";
import { isCustomer } from "../utils/userType.js";
import { getAlertSettings, saveAlertSettings } from "../services/alertService/alertSettingService.js";

/** The logged-in customer (id from the token) and the optional device. Only customers have alert settings. Returns { error } or the values. */
const readTarget = async (req, input) => {
    const { user_id, device_id } = input ?? {};
    const hasDevice = device_id !== undefined && device_id !== null && device_id !== "";
    const deviceId = hasDevice ? Number(device_id) : null;
    // A wrong id must never fall back to "all devices"
    if (hasDevice && (!Number.isSafeInteger(deviceId) || deviceId <= 0)) return { error: ["badRequest", "Invalid device_id"] };
    const user = (await getActor(req.userId))?.user;
    if (!isCustomer(user?.role)) return { error: ["forbidden", "Alert Settings are only for customers"] };
    if (user_id && String(user_id).toLowerCase() !== String(user.id).toLowerCase()) return { error: ["forbidden", "Access denied"] };
    return { userId: user.id, deviceId };
};

const reply = (res, result, message) =>
    result.status ? ResponseService.error(res, result.message, null, result.status) : ResponseService.success(res, message, result.data);

export const GetAlertSettings = async (req, res) => {
    try {
        const target = await readTarget(req, req.query);
        if (target.error) return ResponseService[target.error[0]](res, target.error[1]);
        return reply(res, await getAlertSettings(target.userId, target.deviceId), "Success");
    } catch (err) {
        console.error(err.message);
        return ResponseService.error(res, err.message);
    }
};

export const SaveAlertSettings = async (req, res) => {
    try {
        const target = await readTarget(req, req.body);
        if (target.error) return ResponseService[target.error[0]](res, target.error[1]);
        const result = await saveAlertSettings({ ...target, alerts: req.body?.alerts, actorId: req.userId });
        return reply(res, result, "Alert settings saved");
    } catch (err) {
        console.error(err.message);
        return ResponseService.error(res, err.message);
    }
};
