import { Op, TableHints } from "sequelize";
import { sequelize } from "../../config/db.config.js";
import { userFcmTokenModel, userLoginSessionModel, userModel } from "../../models/index.js";
import { revokedTokenModel } from "../../models/revokedTokenModel.js";
import { hashToken } from "../../utils/permission.js";

/** Phones one user can be logged in on at the same time. */
export const MAX_DEVICES = 5;

const text = (v, max) => (typeof v === "string" && v.trim() ? v.trim().slice(0, max) : null);
const sameId = (a, b) => String(a).toLowerCase() === String(b).toLowerCase();

/** Logs one phone out: its JWT stops working and it gets no more notifications. */
const endSession = async (session, transaction) => {
    await revokedTokenModel.findOrCreate({
        where: { token_hash: session.session_hash },
        defaults: { user_id: session.user_id, expires_at: session.expires_at },
        transaction,
    });
    await userFcmTokenModel.destroy({ where: { session_hash: session.session_hash }, transaction });
    await userLoginSessionModel.destroy({ where: { id: session.id }, transaction });
};

/**
 * Counts this login as one of the user's MAX_DEVICES phones.
 * An older login of the same phone is replaced, and `logoutDeviceId` (picked by the user) is logged out first.
 * @returns {null | object[]} null when saved, or the logged-in phones when there is no free place
 */
export const openSession = ({ userId, jwtToken, expiresAt, fcmToken, deviceId, deviceName, logoutDeviceId }) =>
    sequelize.transaction(async (transaction) => {
        // Logins of one user wait for each other here, so two at the same moment cannot both take the last place
        await userModel.findOne({
            where: { id: userId }, attributes: ["id"], tableHint: TableHints.UPDLOCK, transaction, raw: true,
        });

        const sessionHash = hashToken(jwtToken);
        const device = text(deviceId, 255);
        await userLoginSessionModel.destroy({
            where: { user_id: userId, expires_at: { [Op.lte]: new Date() } }, transaction,
        });
        const sessions = await userLoginSessionModel.findAll({
            where: { user_id: userId }, order: [["created_at", "ASC"]], transaction, raw: true,
        });
        if (sessions.some((s) => s.session_hash === sessionHash)) return null;

        const samePhone = fcmToken && await userFcmTokenModel.findOne({
            where: { user_id: userId, fcm_token_hash: hashToken(fcmToken.trim()) },
            attributes: ["session_hash"], transaction, raw: true,
        });
        const active = [];
        for (const s of sessions) {
            const replaced = (device && s.device_id === device)
                || (samePhone && s.session_hash === samePhone.session_hash)
                || (logoutDeviceId && sameId(s.id, logoutDeviceId));
            if (replaced) await endSession(s, transaction);
            else active.push(s);
        }

        if (active.length >= MAX_DEVICES) {
            return active.map((s) => ({
                id: s.id, device_name: s.device_name || "Unknown device", login_at: s.created_at,
            }));
        }
        await userLoginSessionModel.create({
            user_id: userId, session_hash: sessionHash, device_id: device,
            device_name: text(deviceName, 100), expires_at: expiresAt,
        }, { transaction });
        return null;
    });

export const closeSession = (jwtToken) =>
    userLoginSessionModel.destroy({ where: { session_hash: hashToken(jwtToken) } });

export const deviceLimitError = (devices) => ({ code: "DEVICE_LIMIT_REACHED", max_devices: MAX_DEVICES, devices });
export const DEVICE_LIMIT_MESSAGE =
    `You are already logged in on ${MAX_DEVICES} devices. Please logout from one of them to continue.`;
