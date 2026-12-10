import { DataTypes } from "sequelize";
import { sequelize } from "../../config/db.config.js";

const opts = (tableName) => ({ tableName, freezeTableName: true, timestamps: false });

export const PaymentGatewayInfos = sequelize.define(
  "PaymentGatewayInfos",
  {
    Id: { type: DataTypes.UUID, primaryKey: true, defaultValue: DataTypes.UUIDV4 },
    TransactionId: { type: DataTypes.UUID, allowNull: false },
    GatewayName: { type: DataTypes.STRING(100), allowNull: false },
    PaymentId: { type: DataTypes.STRING(255), allowNull: false },
    OrderId: { type: DataTypes.STRING(255), allowNull: false },
    Status: { type: DataTypes.STRING(50), allowNull: false },
    Signature: { type: DataTypes.STRING(500), allowNull: false },
    RawResponse: { type: DataTypes.TEXT, allowNull: false },
    CreatedAt: { type: DataTypes.DATE, allowNull: false },
    razorpay_key: { type: DataTypes.STRING(255), allowNull: true },
  },
  opts("PaymentGatewayInfos")
);

export const PaymentDetails = sequelize.define(
  "PaymentDetails",
  {
    Id: { type: DataTypes.STRING(100), primaryKey: true },
    Entity: { type: DataTypes.STRING(100), allowNull: true },
    Amount: { type: DataTypes.DECIMAL(18, 2), allowNull: true },
    Currency: { type: DataTypes.STRING(20), allowNull: true },
    PStatus: { type: DataTypes.STRING(50), allowNull: true },
    OrderId: { type: DataTypes.STRING(100), allowNull: true },
    InvoiceId: { type: DataTypes.STRING(100), allowNull: true },
    International: { type: DataTypes.BOOLEAN, allowNull: true },
    Method: { type: DataTypes.STRING(50), allowNull: true },
    AmountRefunded: { type: DataTypes.DECIMAL(18, 2), allowNull: true },
    RefundStatus: { type: DataTypes.STRING(50), allowNull: true },
    Captured: { type: DataTypes.BOOLEAN, allowNull: true },
    PDescription: { type: DataTypes.STRING(500), allowNull: true },
    CardId: { type: DataTypes.STRING(100), allowNull: true },
    Bank: { type: DataTypes.STRING(100), allowNull: true },
    Wallet: { type: DataTypes.STRING(100), allowNull: true },
    Vpa: { type: DataTypes.STRING(100), allowNull: true },
    Email: { type: DataTypes.STRING(255), allowNull: true },
    Contact: { type: DataTypes.STRING(50), allowNull: true },
    Fee: { type: DataTypes.DECIMAL(18, 2), allowNull: true },
    Tax: { type: DataTypes.DECIMAL(18, 2), allowNull: true },
    ErrorCode: { type: DataTypes.STRING(100), allowNull: true },
    ErrorDescription: { type: DataTypes.STRING(500), allowNull: true },
    ErrorSource: { type: DataTypes.STRING(100), allowNull: false, defaultValue: "" },
    ErrorStep: { type: DataTypes.STRING(100), allowNull: true },
    ErrorReason: { type: DataTypes.STRING(255), allowNull: true },
    Rrn: { type: DataTypes.STRING(100), allowNull: true },
    CreatedAt: { type: DataTypes.BIGINT, allowNull: true },
    PProvider: { type: DataTypes.STRING(100), allowNull: true },
    UpiVpa: { type: DataTypes.STRING(100), allowNull: true },
    Reward: { type: DataTypes.STRING(100), allowNull: true },
    PTransaction: { type: DataTypes.STRING(100), allowNull: true },
  },
  opts("PaymentDetails")
);
