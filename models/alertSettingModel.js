import { DataTypes } from "sequelize";
import { sequelize } from "../config/db.config.js";

const opts = (tableName) => ({ tableName, freezeTableName: true, timestamps: false });

/**
 * Which alerts a customer gets as phone notifications.
 * fk_device_id is customer_device.id, or 0 for all vehicles of the customer. A device's own row wins over the 0 row.
 */
export const customer_alert_setting = sequelize.define("customer_alert_setting", {
    user_id: { type: DataTypes.UUID, primaryKey: true, allowNull: false },
    fk_device_id: { type: DataTypes.BIGINT, primaryKey: true, allowNull: false },
    // Same numbers as tbl_alert_log.alert_type
    alert_type: { type: DataTypes.SMALLINT, primaryKey: true, allowNull: false },
    is_enabled: { type: DataTypes.BOOLEAN, allowNull: false },
    updated_by: { type: DataTypes.UUID, allowNull: false },
    updated_at: { type: DataTypes.DATE, allowNull: false, defaultValue: DataTypes.NOW },
}, opts("customer_alert_setting"));

/** Whether a device is above its speed limit now, so one overspeed event sends one notification. */
export const device_overspeed_state = sequelize.define("device_overspeed_state", {
    fk_device_id: { type: DataTypes.BIGINT, primaryKey: true, allowNull: false, autoIncrement: false },
    is_over: { type: DataTypes.BOOLEAN, allowNull: false },
    updated_at: { type: DataTypes.DATE, allowNull: false, defaultValue: DataTypes.NOW },
}, opts("device_overspeed_state"));

/** Last known state of a device per alert the server works out itself, so every change sends one notification. */
export const device_alert_state = sequelize.define("device_alert_state", {
    fk_device_id: { type: DataTypes.BIGINT, primaryKey: true, allowNull: false, autoIncrement: false },
    alert_type: { type: DataTypes.SMALLINT, primaryKey: true, allowNull: false },
    state: { type: DataTypes.STRING(30), allowNull: false },
    updated_at: { type: DataTypes.DATE, allowNull: false, defaultValue: DataTypes.NOW },
}, opts("device_alert_state"));

/** Promotional messages a Manufacturer sent. `recipients` = customers who had Promotional Info on at that moment. */
export const promotional_message = sequelize.define("promotional_message", {
    id: { type: DataTypes.UUID, primaryKey: true, allowNull: false },
    sender_id: { type: DataTypes.UUID, allowNull: false },
    title: { type: DataTypes.STRING(100), allowNull: false },
    body: { type: DataTypes.STRING(500), allowNull: false },
    recipients: { type: DataTypes.INTEGER, allowNull: false },
    created_at: { type: DataTypes.DATE, allowNull: false, defaultValue: DataTypes.NOW },
}, { ...opts("promotional_message"), indexes: [{ fields: ["sender_id", "created_at"] }] });
