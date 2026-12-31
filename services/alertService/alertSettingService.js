import { Op, QueryTypes, TableHints } from "sequelize";
import { sequelize } from "../../config/db.config.js";
import { userModel } from "../../models/index.js";
import { customer_alert_setting } from "../../models/alertSettingModel.js";
import { OVERSPEED_APPLY } from "../../utils/overspeed.js";
import { fillVehicleNames } from "../../utils/vehicleName.js";

const OVERSPEED = 3;
/** fk_device_id of a setting for all vehicles of the customer. */
const ALL = 0;

/**
 * id = tbl_alert_log.alert_type.
 * flag: column of DEVICE_FLAGS_SELECT that decides until the customer saves a choice (1 = on, anything else = off).
 * available false: nothing creates this alert yet, so its switch is saved but no notification comes.
 * account: belongs to the customer and not to a vehicle.
 */
export const ALERTS = [
    { id: 1, name: "Ignition", flag: "is_ignition_enable" },
    { id: 2, name: "AC", flag: "is_ac_enable" },
    { id: OVERSPEED, name: "Over-speed", flag: "has_overspeed_limit" },
    { id: 4, name: "Power" },
    { id: 5, name: "Tamper" },
    { id: 6, name: "SOS", flag: "is_sos_enable" },
    { id: 7, name: "Geofence" },
    { id: 8, name: "Immobilizer" },
    { id: 9, name: "Parking", flag: "enable_parking" },
    { id: 10, name: "Door", flag: "is_door_enable" },
    { id: 11, name: "Stoppage" },
    { id: 12, name: "Subscription Info", account: true },
    { id: 13, name: "Promotional Info", account: true },
    { id: 14, name: "Low Battery" },
    { id: 17, name: "Ignition On/Off in Parking", flag: "enable_parking_on_off" },
    { id: 18, name: "Anti Theft in Parking", flag: "enable_parking_move" },
];
const ALERT_BY_ID = new Map(ALERTS.map((a) => [a.id, a]));

/**
 * Devices bound to a customer. portal_device_master holds the owner; customer_device has a copy that is not
 * cleared when a device is deleted, so both must agree. The two tables have different ids and meet on the IMEI.
 */
export const DEVICE_OWNER_JOIN = `JOIN portal_device_master own
    ON own.imei = cd.device_imei AND own.user_id = cd.CentralUserId AND own.is_deleted = 0`;

/** customer_device_meta_data switches, and has_overspeed_limit = 1 when a speed limit is set for the vehicle. */
export const DEVICE_FLAGS_SELECT = "flags.*, CASE WHEN os.overspeed_limit > 0 THEN 1 ELSE 0 END AS has_overspeed_limit";
export const DEVICE_FLAGS_APPLY = `OUTER APPLY (
    SELECT TOP (1) m.is_ignition_enable, m.is_ac_enable, m.is_door_enable, m.is_sos_enable,
           m.enable_parking, m.enable_parking_on_off, m.enable_parking_move
    FROM customer_device_meta_data m WHERE m.fk_device_id = cd.id ORDER BY m.id DESC
) flags ${OVERSPEED_APPLY}`;

const getDevices = async (userId, transaction) => {
    const rows = await sequelize.query(
        `SELECT cd.id, cd.device_imei AS imei, cd.vehicle_no, ${DEVICE_FLAGS_SELECT}
         FROM customer_device cd ${DEVICE_OWNER_JOIN} ${DEVICE_FLAGS_APPLY}
         WHERE cd.CentralUserId = :userId ORDER BY cd.id`,
        { replacements: { userId }, type: QueryTypes.SELECT, transaction }
    );
    return fillVehicleNames(rows);
};

const key = (userId, deviceId, alertId) => `${String(userId).toLowerCase()}:${Number(deviceId)}:${alertId}`;

/** Function (userId, device, alertId) telling whether that alert is on. `device` is null for the whole account. */
export const loadAlertCheck = async (userIds) => {
    const rows = userIds.length
        ? await customer_alert_setting.findAll({ where: { user_id: { [Op.in]: userIds } }, raw: true })
        : [];
    const saved = new Map(rows.map((r) => [key(r.user_id, r.fk_device_id, r.alert_type), Boolean(r.is_enabled)]));
    return (userId, device, alertId) => {
        const flag = ALERT_BY_ID.get(alertId)?.flag;
        return (device ? saved.get(key(userId, device.id, alertId)) : undefined)
            ?? saved.get(key(userId, ALL, alertId))
            ?? Boolean(flag && device && Number(device[flag]) === 1);
    };
};

const plainNo = (v) => String(v ?? "").replace(/[\s-]/g, "").toUpperCase();

/**
 * Saves Over-speed as on for the customer's devices that have a speed limit now, and removes the saved row of those that
 * have none. A choice "off" of the customer always stays. Call it after a limit or the vehicle of a device changed, with the vehicle numbers or the IMEI it is about.
 */
export const syncOverspeedAlert = async ({ userId, regNos = [], imei = null, actorId, transaction }) => {
    if (!userId) return;
    const numbers = new Set(regNos.map(plainNo));
    const devices = (await getDevices(userId, transaction))
        .filter((d) => (imei ? String(d.imei) === String(imei) : numbers.has(plainNo(d.vehicle_no))));
    if (!devices.length) return;
    // Waits for a save of the customer at the same moment, see saveAlertSettings
    await userModel.findOne({
        where: { id: userId }, attributes: ["id"], tableHint: TableHints.UPDLOCK, transaction, raw: true,
    });
    const mine = { user_id: userId, alert_type: OVERSPEED };
    await customer_alert_setting.destroy({
        where: { ...mine, is_enabled: true, fk_device_id: { [Op.in]: devices.map((d) => d.id) } }, transaction,
    });
    const off = new Set((await customer_alert_setting.findAll({ where: { ...mine, is_enabled: false }, transaction, raw: true }))
        .map((r) => Number(r.fk_device_id)));
    if (off.has(ALL)) return;
    const now = new Date();
    const rows = devices.filter((d) => Number(d.has_overspeed_limit) === 1 && !off.has(Number(d.id))).map((d) => ({
        user_id: userId, fk_device_id: d.id, alert_type: OVERSPEED, is_enabled: true, updated_by: actorId || userId, updated_at: now,
    }));
    if (rows.length) await customer_alert_setting.bulkCreate(rows, { transaction });
};

const NOT_BOUND = { status: 404, message: "This device is not linked to this customer" };

export const getAlertSettings = async (userId, deviceId = null) => {
    const devices = await getDevices(userId);
    const device = deviceId ? devices.find((d) => Number(d.id) === deviceId) : null;
    if (deviceId && !device) return NOT_BOUND;

    const isOn = await loadAlertCheck([userId]);
    const alerts = ALERTS.filter((a) => !device || !a.account).map((a) => {
        const targets = device ? [device] : a.account || !devices.length ? [null] : devices;
        const on = targets.filter((d) => isOn(userId, d, a.id)).length;
        return {
            id: a.id,
            name: a.name,
            enabled: on === targets.length,
            mixed: on > 0 && on < targets.length, // on for some vehicles only
            available: a.available !== false,
        };
    });
    return {
        data: {
            user_id: userId,
            device_id: device ? deviceId : null,
            devices: devices.map((d) => ({ device_id: Number(d.id), vehicle_no: d.vehicle_no, imei: d.imei })),
            alerts,
        },
    };
};

/**
 * alerts: [{ id, enabled }], only the ones to change. Without deviceId the choice counts for every vehicle of the
 * customer, also ones added later, and replaces what was chosen for single vehicles before.
 */
export const saveAlertSettings = async ({ userId, deviceId = null, alerts, actorId }) => {
    if (!Array.isArray(alerts) || !alerts.length || alerts.length > ALERTS.length) {
        return { status: 400, message: "alerts must be a list of { id, enabled }" };
    }
    for (const a of alerts) {
        if (!ALERT_BY_ID.has(a?.id) || typeof a.enabled !== "boolean") {
            return { status: 400, message: "Every alert needs a valid id and enabled as true or false" };
        }
        if (deviceId && ALERT_BY_ID.get(a.id).account) {
            return { status: 400, message: `${ALERT_BY_ID.get(a.id).name} cannot be set for a single vehicle` };
        }
    }
    const ids = alerts.map((a) => a.id);
    if (new Set(ids).size !== ids.length) return { status: 400, message: "The same alert was sent twice" };
    if (deviceId && !(await getDevices(userId)).some((d) => Number(d.id) === deviceId)) return NOT_BOUND;

    await sequelize.transaction(async (transaction) => {
        // Two saves of one customer at the same moment wait for each other here
        await userModel.findOne({
            where: { id: userId }, attributes: ["id"], tableHint: TableHints.UPDLOCK, transaction, raw: true,
        });
        await customer_alert_setting.destroy({
            where: { user_id: userId, alert_type: { [Op.in]: ids }, ...(deviceId && { fk_device_id: deviceId }) },
            transaction,
        });
        const now = new Date();
        await customer_alert_setting.bulkCreate(alerts.map((a) => ({
            user_id: userId, fk_device_id: deviceId ?? ALL, alert_type: a.id, is_enabled: a.enabled,
            updated_by: actorId, updated_at: now,
        })), { transaction });
    });
    return getAlertSettings(userId, deviceId);
};
