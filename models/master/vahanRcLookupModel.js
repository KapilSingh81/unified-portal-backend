import { DataTypes } from "sequelize";
import { sequelize } from "../../config/db.config.js";

/**
 * One row per Vahan RC lookup.
 * OPEN -> RC fetch pending or failed (the next try reuses the row), USED -> RC data fetched and stored.
 * Lookups are free now: amount is 0 and razorpay_order_id holds a "FREE-..." id. CREATED, PAID and FAILED
 * are left from the time when each lookup was paid through Razorpay.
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
