import { Op, UniqueConstraintError } from "sequelize";
import { sequelize } from "../../config/db.config.js";
import { getFcm } from "../../config/firebase.config.js";
import { userFcmTokenModel, userModel } from "../../models/index.js";
import { hashToken } from "../../utils/permission.js";

const MAX_TOKEN_LENGTH = 1024;
const FCM_BATCH = 500; // sendEach limit
const USER_BATCH = 1000; // MSSQL allows 2100 parameters per query

// The app was uninstalled or its token was replaced: this token will never work again
const DEAD_TOKEN_CODES = [
    "messaging/registration-token-not-registered",
    "messaging/invalid-registration-token",
];

const chunk = (list, size) =>
    Array.from({ length: Math.ceil(list.length / size) }, (_, i) => list.slice(i * size, (i + 1) * size));

export const isValidFcmToken = (v) =>
    typeof v === "string" && v.trim().length > 0 && v.trim().length <= MAX_TOKEN_LENGTH;

/**
 * Ties the phone's FCM token to this login. It replaces the older FCM token of the same login (token refresh)
 * and any other login on the same phone, so a phone only gets notifications of the user logged in on it now.
 */
export const registerFcmToken = async ({ userId, fcmToken, jwtToken, expiresAt }) => {
    const token = fcmToken.trim();
    const row = {
        user_id: userId,
        fcm_token: token,
        fcm_token_hash: hashToken(token),
        session_hash: hashToken(jwtToken),
        expires_at: expiresAt,
    };
    const save = () => sequelize.transaction(async (transaction) => {
        await userFcmTokenModel.destroy({
            where: {
                [Op.or]: [
                    { fcm_token_hash: row.fcm_token_hash },
                    { session_hash: row.session_hash },
                    { expires_at: { [Op.lt]: new Date() } },
                ],
            },
            transaction,
        });
        await userFcmTokenModel.create(row, { transaction });
    });

    try {
        await save();
    } catch (err) {
        // The app sent the same token twice at the same moment
        if (!(err instanceof UniqueConstraintError)) throw err;
        await save();
    }
};

/** Logout: this login's phone stops getting notifications, the user's other phones keep getting them. */
export const removeSessionFcmToken = (jwtToken) =>
    userFcmTokenModel.destroy({ where: { session_hash: hashToken(jwtToken) } });

const buildMessage = (row, { title, body, data }) => {
    const expiresMs = new Date(row.expires_at).getTime();
    return {
        token: row.fcm_token,
        notification: { title, body },
        // FCM accepts only string values. Title and body are here too: the app builds a notification of its own from data
        data: Object.fromEntries(
            Object.entries({ title, body, ...data }).filter(([, v]) => v != null)
                .map(([k, v]) => [k, typeof v === "object" ? JSON.stringify(v) : String(v)])
        ),
        // FCM keeps messages for an offline phone; do not let it deliver them after the login has expired
        android: { priority: "high", ttl: Math.max(0, expiresMs - Date.now()) },
        apns: {
            headers: { "apns-priority": "10", "apns-expiration": String(Math.floor(expiresMs / 1000)) },
            payload: { aps: { sound: "default" } },
        },
    };
};

/** Sends to one phone where nobody is logged in yet (signup OTP). Throws when Firebase does not accept it. */
export const sendToPhone = (fcmToken, { title, body, data = {} }, expiresAt) =>
    getFcm().send(buildMessage({ fcm_token: fcmToken.trim(), expires_at: expiresAt }, { title, body, data }));

/** True when the error is about the phone's token and not about Firebase or our setup. */
export const isBadTokenError = (err) =>
    [...DEAD_TOKEN_CODES, "messaging/invalid-argument", "messaging/mismatched-credential"].includes(err?.code);

/**
 * Sends a notification to every phone where these users are logged in right now.
 * Logged-out and expired logins and inactive or deleted users are left out.
 * @returns {{ sent: number, failed: number, errors: string[] }}
 */
export const sendToUsers = async (userIds, { title, body, data = {} }) => {
    const ids = [...new Set([userIds].flat().filter(Boolean))];
    const rows = [];
    for (const batch of chunk(ids, USER_BATCH)) {
        rows.push(...await userFcmTokenModel.findAll({
            where: { user_id: { [Op.in]: batch }, expires_at: { [Op.gt]: new Date() } },
            include: [{
                model: userModel, as: "user", attributes: [], required: true,
                where: { status: true, is_deleted: false },
            }],
            attributes: ["id", "fcm_token", "expires_at"],
            raw: true,
        }));
    }

    const result = { sent: 0, failed: 0, errors: [] };
    if (!rows.length) return result;

    const errors = new Set();
    const deadIds = [];
    for (const batch of chunk(rows, FCM_BATCH)) {
        const { responses } = await getFcm().sendEach(batch.map((row) => buildMessage(row, { title, body, data })));
        responses.forEach((r, i) => {
            if (r.success) {
                result.sent += 1;
                return;
            }
            result.failed += 1;
            errors.add(r.error?.code || "unknown");
            if (DEAD_TOKEN_CODES.includes(r.error?.code)) deadIds.push(batch[i].id);
        });
    }
    for (const batch of chunk(deadIds, USER_BATCH)) {
        await userFcmTokenModel.destroy({ where: { id: { [Op.in]: batch } } });
    }

    result.errors = [...errors];
    if (result.failed) console.error(`FCM: ${result.failed} not sent (${result.errors.join(", ")})`);
    return result;
};
