import { DataTypes } from "sequelize";
import { sequelize } from "../../config/db.config.js";

/**
 * One row per paid Vahan RC lookup.
 * CREATED -> Razorpay order made, PAID -> payment verified (RC fetch pending/failed, retry is free),
 * USED -> RC data fetched and stored, FAILED -> payment signature invalid.
 */
export const vahan_rc_lookup = sequelize.define(
  "vahan_rc_lookup",
  {
    id: { type: DataTypes.UUID, defaultValue: DataTypes.UUIDV4, primaryKey: true, allowNull: false },
    company_id: { type: DataTypes.UUID, allowNull: false },
    user_id: { type: DataTypes.UUID, allowNull: false },
    vehicle_num: { type: DataTypes.STRING(15), allowNull: false },
    amount: { type: DataTypes.DECIMAL(10, 2), allowNull: false },
    currency: { type: DataTypes.STRING(5), allowNull: false, defaultValue: "INR" },
    razorpay_order_id: { type: DataTypes.STRING(100), allowNull: false, unique: true },
    razorpay_payment_id: { type: DataTypes.STRING(100), allowNull: true },
    status: { type: DataTypes.STRING(20), allowNull: false, defaultValue: "CREATED" },
    api_attempts: { type: DataTypes.INTEGER, allowNull: false, defaultValue: 0 },
    api_error: { type: DataTypes.STRING(500), allowNull: true },
    rc_data: { type: DataTypes.TEXT, allowNull: true },
    created_at: { type: DataTypes.DATE, allowNull: false, defaultValue: DataTypes.NOW },
    paid_at: { type: DataTypes.DATE, allowNull: true },
    used_at: { type: DataTypes.DATE, allowNull: true },
  },
  {
    tableName: "vahan_rc_lookup",
    freezeTableName: true,
    timestamps: false,
    indexes: [{ name: "IX_vahan_rc_lookup_company_vehicle", fields: ["company_id", "vehicle_num", "status"] }],
  }
);
