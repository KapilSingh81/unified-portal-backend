import { DataTypes } from "sequelize";
import { sequelize } from "../config/db.config.js";

/** One row per phone that is logged in now. Web logins are not stored here. */
export const userLoginSessionModel = sequelize.define("user_login_session", {
    id: { type: DataTypes.UUID, defaultValue: DataTypes.UUIDV4, primaryKey: true, allowNull: false },
    user_id: { type: DataTypes.UUID, allowNull: false },
    // Hash of the JWT, same as revoked_token.token_hash and user_fcm_token.session_hash
    session_hash: { type: DataTypes.STRING(64), allowNull: false, unique: true },
    device_id: { type: DataTypes.STRING(255), allowNull: true },
    device_name: { type: DataTypes.STRING(100), allowNull: true },
    // Expiry of the JWT: an expired login does not count
    expires_at: { type: DataTypes.DATE, allowNull: false },
    created_at: { type: DataTypes.DATE, allowNull: false, defaultValue: DataTypes.NOW },
}, {
    tableName: "user_login_session",
    freezeTableName: true,
    timestamps: false,
    indexes: [{ fields: ["user_id"] }],
});
