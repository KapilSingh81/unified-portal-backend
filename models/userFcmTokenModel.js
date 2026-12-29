import { DataTypes } from "sequelize";
import { sequelize } from "../config/db.config.js";

/** One row per logged-in app install. The row lives only as long as the login (JWT) that registered it. */
export const userFcmTokenModel = sequelize.define("user_fcm_token", {
    id: { type: DataTypes.UUID, defaultValue: DataTypes.UUIDV4, primaryKey: true, allowNull: false },
    user_id: { type: DataTypes.UUID, allowNull: false },
    fcm_token: { type: DataTypes.STRING(1024), allowNull: false },
    // The token itself is too long for a unique index
    fcm_token_hash: { type: DataTypes.STRING(64), allowNull: false, unique: true },
    // Hash of the JWT, same as revoked_token.token_hash
    session_hash: { type: DataTypes.STRING(64), allowNull: false },
    // Expiry of the JWT: nothing is sent after this
    expires_at: { type: DataTypes.DATE, allowNull: false },
    created_at: { type: DataTypes.DATE, allowNull: false, defaultValue: DataTypes.NOW },
}, {
    tableName: "user_fcm_token",
    freezeTableName: true,
    timestamps: false,
    indexes: [{ fields: ["user_id"] }, { fields: ["session_hash"] }],
});
