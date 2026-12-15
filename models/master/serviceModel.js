import { DataTypes } from "sequelize";
import { sequelize } from "../../config/db.config.js";

export const service_master = sequelize.define(
  "service_master",
  {
    pk_service_id: { type: DataTypes.BIGINT, primaryKey: true, autoIncrement: true },
    service_name: { type: DataTypes.STRING(255), allowNull: false },
    service_description: { type: DataTypes.STRING(500), allowNull: false },
    created_date: { type: DataTypes.DATE, allowNull: true },
    updated_date: { type: DataTypes.DATE, allowNull: true },
    deleted_date: { type: DataTypes.DATE, allowNull: true },
    IsDeleted: { type: DataTypes.INTEGER, allowNull: false, defaultValue: 0 },
    min_rate: { type: DataTypes.DECIMAL(18, 2), allowNull: false, defaultValue: 0 },
    max_rate: { type: DataTypes.DECIMAL(18, 2), allowNull: false, defaultValue: 0 },
  },
  { tableName: "service_master", freezeTableName: true, timestamps: false }
);
