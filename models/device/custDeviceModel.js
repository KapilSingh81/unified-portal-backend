import { DataTypes } from "sequelize";
import { sequelize } from "../../config/db.config.js";

export const cust_device_master = sequelize.define(
  "cust_device_master",
  {
    pk_assigned_id: { type: DataTypes.BIGINT, primaryKey: true, autoIncrement: true },
    company_id: { type: DataTypes.UUID, allowNull: false },
    fk_device_id: { type: DataTypes.BIGINT, allowNull: false },
    fk_assigned_to_user_id: { type: DataTypes.UUID, allowNull: false },
    fk_assigned_by_user_id: { type: DataTypes.UUID, allowNull: false },
    assigned_datetime: { type: DataTypes.DATE, allowNull: false },
    created_by: { type: DataTypes.UUID, allowNull: false },
    created_date: { type: DataTypes.DATE, allowNull: false },
    deleted_by: { type: DataTypes.UUID, allowNull: true },
    deleted_date: { type: DataTypes.DATE, allowNull: true },
    is_active: { type: DataTypes.BOOLEAN, allowNull: true },
  },
  { tableName: "cust_device_master", freezeTableName: true, timestamps: false }
);
