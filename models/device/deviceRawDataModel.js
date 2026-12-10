import { DataTypes } from "sequelize";
import { sequelize } from "../../config/db.config.js";

export const device_raw_data = sequelize.define(
  "device_raw_data",
  {
    pk_raw_string_id: { type: DataTypes.BIGINT, primaryKey: true, autoIncrement: true },
    imei_no: { type: DataTypes.STRING(100), allowNull: false },
    raw_string_datetime: { type: DataTypes.DATE, allowNull: false },
    device_raw_string: { type: DataTypes.STRING(4000), allowNull: false },
    log_by: { type: DataTypes.INTEGER, allowNull: false },
    log_date: { type: DataTypes.DATE, allowNull: false },
  },
  { tableName: "device_raw_data", freezeTableName: true, timestamps: false }
);
