import { DataTypes } from "sequelize";
import { sequelize } from "../../config/db.config.js";

const customerPlanColumns = {
  pk_plan_id: { type: DataTypes.INTEGER, primaryKey: true, autoIncrement: true },
  company_id: { type: DataTypes.UUID, allowNull: false },
  user_id: { type: DataTypes.UUID, allowNull: false },
  role_id: { type: DataTypes.UUID, allowNull: true },
  fk_category_id: { type: DataTypes.INTEGER, allowNull: false },
  fk_sub_category_id: { type: DataTypes.INTEGER, allowNull: false },
  days: { type: DataTypes.DECIMAL(18, 2), allowNull: false },
  extra_days: { type: DataTypes.DECIMAL(18, 2), allowNull: false },
  plan_rate: { type: DataTypes.DECIMAL(18, 2), allowNull: false },
  created_on: { type: DataTypes.DATE, allowNull: false, defaultValue: DataTypes.NOW },
  created_by: { type: DataTypes.UUID, allowNull: true },
  updated_on: { type: DataTypes.DATE, allowNull: false, defaultValue: DataTypes.NOW },
  updated_by: { type: DataTypes.UUID, allowNull: true },
  deleted_on: { type: DataTypes.DATE, allowNull: false, defaultValue: DataTypes.NOW },
  deleted_by: { type: DataTypes.UUID, allowNull: true },
  is_deleted: { type: DataTypes.BOOLEAN, allowNull: false, defaultValue: false },
  is_active: { type: DataTypes.BOOLEAN, allowNull: false, defaultValue: true },
  plan_start_date: { type: DataTypes.DATE, allowNull: false, defaultValue: DataTypes.NOW },
  plan_end_date: { type: DataTypes.DATE, allowNull: false, defaultValue: DataTypes.NOW },
  fk_device_category_id: { type: DataTypes.INTEGER, allowNull: false },
  fk_device_subcategory_id: { type: DataTypes.INTEGER, allowNull: false },
  fk_integrator_code: { type: DataTypes.INTEGER, allowNull: false, defaultValue: 0 },
  fk_backend_id: { type: DataTypes.INTEGER, allowNull: true, defaultValue: 0 },
  fk_sim_profile_id: { type: DataTypes.INTEGER, allowNull: true, defaultValue: 0 },
};

export const customer_plan_master = sequelize.define(
  "customer_plan_master",
  customerPlanColumns,
  { tableName: "customer_plan_master", freezeTableName: true, timestamps: false, hasTrigger: true }
);

export const customer_plan_master_default = sequelize.define(
  "customer_plan_master_default",
  { ...customerPlanColumns },
  { tableName: "customer_plan_master_default", freezeTableName: true, timestamps: false }
);
