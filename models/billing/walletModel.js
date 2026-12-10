import { DataTypes } from "sequelize";
import { sequelize } from "../../config/db.config.js";

export const user_wallets = sequelize.define(
  "user_wallets",
  {
    wallet_id: { type: DataTypes.UUID, primaryKey: true, defaultValue: DataTypes.UUIDV4 },
    company_id: { type: DataTypes.UUID, allowNull: false },
    user_id: { type: DataTypes.UUID, allowNull: false },
    wallet_balance: { type: DataTypes.DECIMAL(18, 2), allowNull: false },
    wallet_currency: { type: DataTypes.STRING(20), allowNull: false, defaultValue: "INR" },
    wallet_status: { type: DataTypes.STRING(50), allowNull: false, defaultValue: "Active" },
    created_at: { type: DataTypes.DATE, allowNull: false },
    updated_at: { type: DataTypes.DATE, allowNull: false },
  },
  { tableName: "user_wallets", freezeTableName: true, timestamps: false, hasTrigger: true }
);

export const user_wallet_transactions = sequelize.define(
  "user_wallet_transactions",
  {
    transaction_id: { type: DataTypes.UUID, primaryKey: true, defaultValue: DataTypes.UUIDV4 },
    company_id: { type: DataTypes.UUID, allowNull: false },
    wallet_id: { type: DataTypes.UUID, allowNull: false },
    transaction_type: { type: DataTypes.STRING(50), allowNull: false },
    amount: { type: DataTypes.DECIMAL(18, 2), allowNull: false },
    description: { type: DataTypes.STRING(500), allowNull: false, defaultValue: "" },
    transaction_time: { type: DataTypes.DATE, allowNull: false },
    post_by: { type: DataTypes.UUID, allowNull: false },
    transaction_status: { type: DataTypes.STRING(50), allowNull: false },
    activation_request_id: { type: DataTypes.UUID, allowNull: true },
    posted_by: { type: DataTypes.UUID, allowNull: true },
    posted_date: { type: DataTypes.DATE, allowNull: true },
    entry_status: { type: DataTypes.STRING(50), allowNull: true },
    action_by: { type: DataTypes.UUID, allowNull: true },
    action_date: { type: DataTypes.DATE, allowNull: true },
    razorpay_key: { type: DataTypes.STRING(255), allowNull: true },
    receiver_user_id: { type: DataTypes.UUID, allowNull: true },
  },
  { tableName: "user_wallet_transactions", freezeTableName: true, timestamps: false, hasTrigger: true }
);
