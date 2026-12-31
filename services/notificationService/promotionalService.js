import { randomUUID } from "crypto";
import { QueryTypes } from "sequelize";
import { sequelize } from "../../config/db.config.js";
import { hasFcmKey } from "../../config/firebase.config.js";
import { customer_alert_setting, promotional_message } from "../../models/alertSettingModel.js";
import { userModel } from "../../models/index.js";
import { getSubtreeIds } from "../../utils/helper.js";
import { isCustomer, roleIdsWhere } from "../../utils/userType.js";
import { sendToUsers } from "./fcmService.js";

const PROMOTIONAL = 13; // tbl_alert_log.alert_type and the switch in the customer's Alert Settings
const TITLE_MAX = 100;
const BODY_MAX = 500;
const LOG_BATCH = 300;

const lower = (id) => String(id).toLowerCase();
const text = (v) => (typeof v === "string" ? v.trim() : "");

/** Customers who switched Promotional Info on. It is off until they do. */
const wantPromotions = async () => {
    const rows = await customer_alert_setting.findAll({
        where: { alert_type: PROMOTIONAL, fk_device_id: 0, is_enabled: true }, attributes: ["user_id"], raw: true,
    });
    return new Set(rows.map((r) => lower(r.user_id)));
};

/** All active customers below the Manufacturer, also those of its dealers, and the ones who want promotions. */
const findRecipients = async (manufacturer) => {
    const [roleIds, below, wanted] = await Promise.all([
        roleIdsWhere(manufacturer.company_id, isCustomer), getSubtreeIds(manufacturer.id), wantPromotions(),
    ]);
    if (!roleIds.length) return { total: 0, ids: [] };
    const tree = new Set(below.map(lower));
    const users = await userModel.findAll({
        where: { role_id: roleIds, is_deleted: false, status: true }, attributes: ["id"], raw: true,
    });
    const ids = users.map((u) => u.id).filter((id) => tree.has(lower(id)));
    return { total: ids.length, ids: ids.filter((id) => wanted.has(lower(id))) };
};

export const getPromotions = async (manufacturer) => {
    const [{ total, ids }, messages] = await Promise.all([
        findRecipients(manufacturer),
        promotional_message.findAll({
            where: { sender_id: manufacturer.id }, attributes: ["id", "title", "body", "recipients", "created_at"],
            order: [["created_at", "DESC"]], limit: 50, raw: true,
        }),
    ]);
    return { data: { customers: total, recipients: ids.length, messages } };
};

/** Puts the message into tbl_alert_log for every recipient; the alert notifier sends it from there. */
export const sendPromotion = async (manufacturer, input) => {
    const title = text(input?.title);
    const body = text(input?.body);
    if (!title || title.length > TITLE_MAX) return { status: 400, message: `Title is required, at most ${TITLE_MAX} characters` };
    if (!body || body.length > BODY_MAX) return { status: 400, message: `Message is required, at most ${BODY_MAX} characters` };
    if (!hasFcmKey()) return { status: 503, message: "Notifications are not set up on the server: the Firebase key is missing" };
    const { ids } = await findRecipients(manufacturer);
    if (!ids.length) return { status: 409, message: "No customer has Promotional Info turned on" };

    const id = randomUUID();
    await sequelize.transaction(async (transaction) => {
        await promotional_message.create({ id, sender_id: manufacturer.id, title, body, recipients: ids.length }, { transaction });
        for (let i = 0; i < ids.length; i += LOG_BATCH) {
            const infos = ids.slice(i, i + LOG_BATCH).map((user_id) => JSON.stringify({ message_id: id, user_id }));
            // Not about a vehicle: fk_device_id 0
            await sequelize.query(
                `INSERT INTO tbl_alert_log (fk_device_id, time_stamp, alert_type, alert_json, creation_time, issync)
                 SELECT 0, GETDATE(), ${PROMOTIONAL}, v.info, GETDATE(), 0 FROM (VALUES ${infos.map(() => "(?)").join(",")}) v (info)`,
                { replacements: infos, transaction }
            );
        }
    });
    return { message: `Message is being sent to ${ids.length} customer${ids.length === 1 ? "" : "s"}` };
};

/** Claims waiting promotional rows of tbl_alert_log (issync = 1) and sends them; who switched it off meanwhile gets nothing. */
export const sendWaitingPromotions = async () => {
    const rows = await sequelize.query(
        `UPDATE TOP (500) a SET issync = 1 OUTPUT inserted.alert_json
         FROM tbl_alert_log a WITH (ROWLOCK, READPAST)
         WHERE a.issync = 0 AND a.alert_type = ${PROMOTIONAL} AND a.creation_time > DATEADD(DAY, -1, GETDATE())`,
        { type: QueryTypes.SELECT }
    );
    if (!rows.length) return;
    const wanted = await wantPromotions();
    const byMessage = new Map();
    for (const { message_id, user_id } of rows.map((r) => JSON.parse(r.alert_json))) {
        if (wanted.has(lower(user_id))) byMessage.set(message_id, [...(byMessage.get(message_id) ?? []), user_id]);
    }
    for (const [id, userIds] of byMessage) {
        try {
            const message = await promotional_message.findByPk(id, { raw: true });
            if (message) await sendToUsers(userIds, { title: message.title, body: message.body, data: { type: "PROMOTIONAL", alert_id: PROMOTIONAL, message_id: id } });
        } catch (err) {
            console.error("promotional message not sent:", err.message);
        }
    }
};
