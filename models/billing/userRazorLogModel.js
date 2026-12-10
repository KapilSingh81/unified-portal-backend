import { DataTypes } from "sequelize";
import { sequelize } from "../../config/db.config.js";

export const user_razor_log = sequelize.define(
  "user_razor_log",
  {
    log_id: { type: DataTypes.BIGINT, primaryKey: true, autoIncrement: true },
    company_id: { type: DataTypes.UUID, allowNull: false },
    pk_user_id: { type: DataTypes.UUID, allowNull: false },
    user_razor_code: { type: DataTypes.STRING(255), allowNull: false },
    log_by: { type: DataTypes.UUID, allowNull: false },
    log_datetime: { type: DataTypes.DATE, allowNull: false, defaultValue: DataTypes.NOW },
  },
  { tableName: "user_razor_log", freezeTableName: true, timestamps: false }
);
