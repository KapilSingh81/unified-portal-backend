import { DataTypes } from "sequelize";
import { sequelize } from "../../config/db.config.js";

const opts = (tableName) => ({ tableName, freezeTableName: true, timestamps: false });

export const master_payment_mode = sequelize.define(
  "master_payment_mode",
  {
    payment_mode_id: { type: DataTypes.BIGINT, primaryKey: true, autoIncrement: true },
    payment_mode: { type: DataTypes.STRING(100), allowNull: false },
  },
  opts("master_payment_mode")
);

export const master_payment_status = sequelize.define(
  "master_payment_status",
  {
    payment_status_id: { type: DataTypes.BIGINT, primaryKey: true, autoIncrement: true },
    patment_status: { type: DataTypes.STRING(100), allowNull: false },
  },
  opts("master_payment_status")
);

export const request_status = sequelize.define(
  "request_status",
  {
    request_status_id: { type: DataTypes.INTEGER, primaryKey: true, autoIncrement: true },
    request_status_name: { type: DataTypes.STRING(100), allowNull: false },
  },
  opts("request_status")
);

export const master_complaint_priority = sequelize.define(
  "master_complaint_priority",
  {
    pk_priority_id: { type: DataTypes.BIGINT, primaryKey: true, autoIncrement: true },
    priority_name: { type: DataTypes.STRING(100), allowNull: false },
  },
  opts("master_complaint_priority")
);

export const master_support_group = sequelize.define(
  "master_support_group",
  {
    support_group_id: { type: DataTypes.BIGINT, primaryKey: true, autoIncrement: true },
    company_id: { type: DataTypes.UUID, allowNull: true },
    support_group_name: { type: DataTypes.STRING(255), allowNull: false },
    created_date: { type: DataTypes.DATE, allowNull: false },
    created_by: { type: DataTypes.UUID, allowNull: true },
    IsActive: { type: DataTypes.BOOLEAN, allowNull: false, defaultValue: true },
  },
  opts("master_support_group")
);

export const member_group_map = sequelize.define(
  "member_group_map",
  {
    map_id: { type: DataTypes.BIGINT, primaryKey: true, autoIncrement: true },
    member_id: { type: DataTypes.UUID, allowNull: false },
    support_group_id: { type: DataTypes.BIGINT, allowNull: false },
  },
  opts("member_group_map")
);

export const master_refrence_type = sequelize.define(
  "master_refrence_type",
  {
    pk_reftye_id: { type: DataTypes.BIGINT, primaryKey: true, autoIncrement: true },
    ref_type_name: { type: DataTypes.STRING(255), allowNull: false },
    created_by: { type: DataTypes.UUID, allowNull: true },
    created_date: { type: DataTypes.DATE, allowNull: false },
    is_deleted: { type: DataTypes.INTEGER, allowNull: false, defaultValue: 0 },
  },
  opts("master_refrence_type")
);
