import { DataTypes } from "sequelize";
import { sequelize } from "../../config/db.config.js";

export const portal_device_master = sequelize.define(
  "portal_device_master",
  {
    device_id: { type: DataTypes.INTEGER, primaryKey: true, autoIncrement: true },
    uid: { type: DataTypes.STRING(100), allowNull: false },
    imei: { type: DataTypes.STRING(100), allowNull: false },
    iccid: { type: DataTypes.STRING(100), allowNull: false },
    company_id: { type: DataTypes.UUID, allowNull: false },
    user_id: { type: DataTypes.UUID, allowNull: false },
    assigned_by_user_id: { type: DataTypes.UUID, allowNull: true },
    fk_device_type_id: { type: DataTypes.INTEGER, allowNull: true },
    created_date: { type: DataTypes.DATE, allowNull: true },
    updated_date: { type: DataTypes.DATE, allowNull: true },
    is_active: { type: DataTypes.BOOLEAN, allowNull: false, defaultValue: true },
    is_deleted: { type: DataTypes.BOOLEAN, allowNull: false, defaultValue: false },
    ref_no: { type: DataTypes.STRING(100), allowNull: true },
    fk_device_make_id: { type: DataTypes.INTEGER, allowNull: true },
    fk_device_model_id: { type: DataTypes.INTEGER, allowNull: true },
    fk_sim_type_id: { type: DataTypes.INTEGER, allowNull: true },
    fk_backend_id: { type: DataTypes.INTEGER, allowNull: true },
    created_by: { type: DataTypes.UUID, allowNull: true },
    deleted_by: { type: DataTypes.UUID, allowNull: true },
    updated_by: { type: DataTypes.UUID, allowNull: true },
  },
  { tableName: "portal_device_master", freezeTableName: true, timestamps: false, hasTrigger: true }
);

export const portal_device_master_log = sequelize.define(
  "portal_device_master_log",
  {
    device_log_id: { type: DataTypes.INTEGER, primaryKey: true, autoIncrement: true },
    uid: { type: DataTypes.STRING(100), allowNull: false },
    imei: { type: DataTypes.STRING(100), allowNull: false },
    iccid: { type: DataTypes.STRING(100), allowNull: false },
    company_id: { type: DataTypes.UUID, allowNull: false },
    user_id: { type: DataTypes.UUID, allowNull: false },
    assigned_by_user_id: { type: DataTypes.UUID, allowNull: true },
    fk_device_type_id: { type: DataTypes.INTEGER, allowNull: true },
    created_date: { type: DataTypes.DATE, allowNull: true },
    updated_date: { type: DataTypes.DATE, allowNull: true },
    is_active: { type: DataTypes.BOOLEAN, allowNull: false, defaultValue: true },
    is_deleted: { type: DataTypes.BOOLEAN, allowNull: false, defaultValue: false },
    ref_no: { type: DataTypes.STRING(100), allowNull: true },
    fk_device_make_id: { type: DataTypes.INTEGER, allowNull: true },
    fk_device_model_id: { type: DataTypes.INTEGER, allowNull: true },
    fk_device_id: { type: DataTypes.INTEGER, allowNull: false },
    fk_sim_type_id: { type: DataTypes.INTEGER, allowNull: true },
  },
  { tableName: "portal_device_master_log", freezeTableName: true, timestamps: false }
);

export const portal_device_master_delete_log = sequelize.define(
  "portal_device_master_delete_log",
  {
    log_id: { type: DataTypes.INTEGER, primaryKey: true, autoIncrement: true },
    device_id: { type: DataTypes.INTEGER, allowNull: false },
    uid: { type: DataTypes.STRING(100), allowNull: false },
    imei: { type: DataTypes.STRING(100), allowNull: false },
    iccid: { type: DataTypes.STRING(100), allowNull: false },
    company_id: { type: DataTypes.UUID, allowNull: false },
    user_id: { type: DataTypes.UUID, allowNull: false },
    assigned_by_user_id: { type: DataTypes.UUID, allowNull: true },
    fk_device_type_id: { type: DataTypes.INTEGER, allowNull: true },
    created_date: { type: DataTypes.DATE, allowNull: true },
    updated_date: { type: DataTypes.DATE, allowNull: true },
    is_active: { type: DataTypes.BOOLEAN, allowNull: false, defaultValue: true },
    is_deleted: { type: DataTypes.BOOLEAN, allowNull: false, defaultValue: false },
    ref_no: { type: DataTypes.STRING(100), allowNull: true },
    fk_device_make_id: { type: DataTypes.INTEGER, allowNull: true },
    fk_device_model_id: { type: DataTypes.INTEGER, allowNull: true },
    fk_sim_type_id: { type: DataTypes.INTEGER, allowNull: true },
    deleted_by: { type: DataTypes.UUID, allowNull: true },
    deleted_date: { type: DataTypes.DATE, allowNull: false, defaultValue: DataTypes.NOW },
  },
  { tableName: "portal_device_master_delete_log", freezeTableName: true, timestamps: false }
);
