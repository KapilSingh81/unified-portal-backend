import { DataTypes } from "sequelize";
import { sequelize } from "../../config/db.config.js";

export const complaint_master = sequelize.define(
  "complaint_master",
  {
    pk_complaint_id: { type: DataTypes.BIGINT, primaryKey: true, autoIncrement: true },
    complaint_name: { type: DataTypes.STRING(255), allowNull: false },
    complaint_description: { type: DataTypes.STRING(500), allowNull: false },
    created_date: { type: DataTypes.DATE, allowNull: true },
    updated_date: { type: DataTypes.DATE, allowNull: true },
    deleted_date: { type: DataTypes.DATE, allowNull: true },
    IsDeleted: { type: DataTypes.INTEGER, allowNull: false, defaultValue: 0 },
  },
  { tableName: "complaint_master", freezeTableName: true, timestamps: false }
);
