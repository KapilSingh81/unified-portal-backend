import { DataTypes } from "sequelize";
import { sequelize } from "../../config/db.config.js";

export const device_upload_master = sequelize.define(
  "device_upload_master",
  {
    pk_upload_id: { type: DataTypes.BIGINT, primaryKey: true, autoIncrement: true },
    fk_device_id: { type: DataTypes.INTEGER, allowNull: false },
    device_sno: { type: DataTypes.STRING(255), allowNull: false },
    activation_string: { type: DataTypes.STRING(4000), allowNull: false },
    creation_date: { type: DataTypes.DATE, allowNull: false, defaultValue: DataTypes.NOW },
    updated_date: { type: DataTypes.DATE, allowNull: false, defaultValue: DataTypes.NOW },
  },
  { tableName: "device_upload_master", freezeTableName: true, timestamps: false }
);
