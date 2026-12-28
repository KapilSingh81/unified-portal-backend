import { DataTypes } from "sequelize";
import { sequelize } from "../../config/db.config.js";

/**
 * One row per driving licence lookup.
 * OPEN -> DL fetch pending or failed (the next try reuses the row), USED -> DL data fetched and stored.
 * Lookups are free now: amount is 0 and razorpay_order_id holds a "FREE-..." id. CREATED, PAID and FAILED
 * are left from the time when each lookup was paid through Razorpay.
 */
export const driver_dl_lookup = sequelize.define(
  "driver_dl_lookup",
  {
    id: { type: DataTypes.UUID, defaultValue: DataTypes.UUIDV4, primaryKey: true, allowNull: false },
    company_id: { type: DataTypes.UUID, allowNull: false },
    user_id: { type: DataTypes.UUID, allowNull: false },
    customer_id: { type: DataTypes.UUID, allowNull: false },
    dob: { type: DataTypes.DATEONLY, allowNull: false },
    dl_number: { type: DataTypes.STRING(32), allowNull: false },
    amount: { type: DataTypes.DECIMAL(10, 2), allowNull: false },
    currency: { type: DataTypes.STRING(5), allowNull: false, defaultValue: "INR" },
    razorpay_order_id: { type: DataTypes.STRING(100), allowNull: false, unique: true },
    razorpay_payment_id: { type: DataTypes.STRING(100), allowNull: true },
    status: { type: DataTypes.STRING(20), allowNull: false, defaultValue: "CREATED" },
    api_attempts: { type: DataTypes.INTEGER, allowNull: false, defaultValue: 0 },
    api_error: { type: DataTypes.STRING(500), allowNull: true },
    dl_data: { type: DataTypes.TEXT, allowNull: true },
    created_at: { type: DataTypes.DATE, allowNull: false, defaultValue: DataTypes.NOW },
    paid_at: { type: DataTypes.DATE, allowNull: true },
    used_at: { type: DataTypes.DATE, allowNull: true },
  },
  {
    tableName: "driver_dl_lookup",
    freezeTableName: true,
    timestamps: false,
    indexes: [{ name: "IX_driver_dl_lookup_company_licence", fields: ["company_id", "dl_number", "status"] }],
  }
);
