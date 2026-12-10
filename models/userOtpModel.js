import { DataTypes } from "sequelize";
import { sequelize } from "../config/db.config.js";

export const user_otp = sequelize.define(
  "user_otp",
  {
    otp_id: { type: DataTypes.UUID, primaryKey: true, defaultValue: DataTypes.UUIDV4 },
    otp_type: { type: DataTypes.STRING(50), allowNull: false },
    otp_on: { type: DataTypes.STRING(255), allowNull: false },
    otp: { type: DataTypes.STRING(20), allowNull: false },
    created_on: { type: DataTypes.DATE, allowNull: false },
    updated_on: { type: DataTypes.DATE, allowNull: false },
    opt_status: { type: DataTypes.INTEGER, allowNull: false },
    user_id: { type: DataTypes.UUID, allowNull: false },
    company_id: { type: DataTypes.UUID, allowNull: false },
  },
  { tableName: "user_otp", freezeTableName: true, timestamps: false }
);
