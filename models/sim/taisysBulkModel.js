import { DataTypes } from "sequelize";
import { sequelize } from "../../config/db.config.js";

const opts = (tableName) => ({ tableName, freezeTableName: true, timestamps: false });

export const taisys_bulk_request_master = sequelize.define(
  "taisys_bulk_request_master",
  {
    pk_taisys_request_id: { type: DataTypes.BIGINT, primaryKey: true, autoIncrement: true },
    company_id: { type: DataTypes.UUID, allowNull: false },
    taisys_request_no: { type: DataTypes.STRING(100), allowNull: false },
    fk_plan_category_id: { type: DataTypes.INTEGER, allowNull: false },
    fk_plan_sub_category_id: { type: DataTypes.INTEGER, allowNull: false },
    validity: { type: DataTypes.DECIMAL(18, 2), allowNull: false },
    action_name: { type: DataTypes.STRING(100), allowNull: false },
    created_by: { type: DataTypes.UUID, allowNull: false },
    created_date: { type: DataTypes.DATE, allowNull: false },
    updated_by: { type: DataTypes.UUID, allowNull: false },
    updated_date: { type: DataTypes.DATE, allowNull: false },
    deleted: { type: DataTypes.BOOLEAN, allowNull: false, defaultValue: false },
    fk_device_category_id: { type: DataTypes.INTEGER, allowNull: false },
    fk_device_subcategory_id: { type: DataTypes.INTEGER, allowNull: false },
    fk_sim_type_id: { type: DataTypes.INTEGER, allowNull: false },
    fk_backend_id: { type: DataTypes.INTEGER, allowNull: false },
    plan_rate: { type: DataTypes.DECIMAL(18, 2), allowNull: false },
    total_amount: { type: DataTypes.DECIMAL(18, 2), allowNull: false },
    sim_count: { type: DataTypes.INTEGER, allowNull: false },
    fk_sim_profile_id: { type: DataTypes.INTEGER, allowNull: false },
  },
  opts("taisys_bulk_request_master")
);

export const taisys_bulk_request_child = sequelize.define(
  "taisys_bulk_request_child",
  {
    pk_upload_sim_id: { type: DataTypes.BIGINT, primaryKey: true, autoIncrement: true },
    fk_taisys_request_id: { type: DataTypes.BIGINT, allowNull: false },
    request_iccid: { type: DataTypes.STRING(100), allowNull: false },
  },
  opts("taisys_bulk_request_child")
);
