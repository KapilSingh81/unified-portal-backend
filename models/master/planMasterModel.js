import { DataTypes } from "sequelize";
import { sequelize } from "../../config/db.config.js";

export const master_plan_category = sequelize.define(
  "master_plan_category",
  {
    pk_category_id: { type: DataTypes.INTEGER, primaryKey: true, autoIncrement: true },
    category_name: { type: DataTypes.STRING(255), allowNull: false },
    created_on: { type: DataTypes.DATE, allowNull: false, defaultValue: DataTypes.NOW },
    created_by: { type: DataTypes.UUID, allowNull: true },
    updated_on: { type: DataTypes.DATE, allowNull: false, defaultValue: DataTypes.NOW },
    updated_by: { type: DataTypes.UUID, allowNull: true },
    deleted_on: { type: DataTypes.DATE, allowNull: false, defaultValue: DataTypes.NOW },
    deleted_by: { type: DataTypes.UUID, allowNull: true },
    is_deleted: { type: DataTypes.BOOLEAN, allowNull: false, defaultValue: false },
    is_active: { type: DataTypes.BOOLEAN, allowNull: false, defaultValue: true },
    action_name: { type: DataTypes.STRING(100), allowNull: false, defaultValue: "" },
    is_check: { type: DataTypes.BOOLEAN, allowNull: false, defaultValue: false },
  },
  { tableName: "master_plan_category", freezeTableName: true, timestamps: false }
);

export const maste_plan_sub_category = sequelize.define(
  "maste_plan_sub_category",
  {
    pk_sub_category_id: { type: DataTypes.INTEGER, primaryKey: true, autoIncrement: true },
    fk_category_id: { type: DataTypes.INTEGER, allowNull: false },
    sub_category_name: { type: DataTypes.STRING(255), allowNull: false },
    days: { type: DataTypes.INTEGER, allowNull: false, defaultValue: 0 },
    extra_days: { type: DataTypes.INTEGER, allowNull: false, defaultValue: 0 },
    plan_rate: { type: DataTypes.DECIMAL(18, 2), allowNull: false, defaultValue: 0 },
    created_on: { type: DataTypes.DATE, allowNull: false, defaultValue: DataTypes.NOW },
    created_by: { type: DataTypes.UUID, allowNull: true },
    updated_on: { type: DataTypes.DATE, allowNull: false, defaultValue: DataTypes.NOW },
    updated_by: { type: DataTypes.UUID, allowNull: true },
    deleted_on: { type: DataTypes.DATE, allowNull: false, defaultValue: DataTypes.NOW },
    deleted_by: { type: DataTypes.UUID, allowNull: true },
    is_deleted: { type: DataTypes.BOOLEAN, allowNull: false, defaultValue: false },
    is_active: { type: DataTypes.BOOLEAN, allowNull: false, defaultValue: true },
    validityInDays: { type: DataTypes.DECIMAL(18, 2), allowNull: true, defaultValue: 0 },
  },
  { tableName: "maste_plan_sub_category", freezeTableName: true, timestamps: false }
);
