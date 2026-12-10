import { DataTypes } from "sequelize";
import { sequelize } from "../../config/db.config.js";

export const sim_api_log = sequelize.define(
  "sim_api_log",
  {
    log_id: { type: DataTypes.BIGINT, primaryKey: true, autoIncrement: true },
    iccid: { type: DataTypes.STRING(100), allowNull: false },
    request_time: { type: DataTypes.DATE, allowNull: false },
    response_time: { type: DataTypes.DATE, allowNull: true },
    is_success: { type: DataTypes.BOOLEAN, allowNull: false },
    http_status_code: { type: DataTypes.INTEGER, allowNull: true },
    response_json: { type: DataTypes.TEXT, allowNull: false },
    error_message: { type: DataTypes.STRING(1000), allowNull: false, defaultValue: "" },
  },
  { tableName: "sim_api_log", freezeTableName: true, timestamps: false }
);
