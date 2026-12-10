import { DataTypes } from "sequelize";
import { sequelize } from "../../config/db.config.js";

const opts = (tableName) => ({ tableName, freezeTableName: true, timestamps: false });

export const user_complaint = sequelize.define(
  "user_complaint",
  {
    pk_complaint_id: { type: DataTypes.BIGINT, primaryKey: true, autoIncrement: true },
    company_id: { type: DataTypes.UUID, allowNull: false },
    fk_complaint_category_id: { type: DataTypes.BIGINT, allowNull: false },
    fk_ref_id: { type: DataTypes.BIGINT, allowNull: false },
    ref_value: { type: DataTypes.STRING(255), allowNull: false },
    complaint_description: { type: DataTypes.STRING(1000), allowNull: false },
    fk_complaint_status_id: { type: DataTypes.BIGINT, allowNull: false },
    complaint_datetime: { type: DataTypes.DATE, allowNull: false },
    complaint_by: { type: DataTypes.UUID, allowNull: false },
    last_updated_by: { type: DataTypes.UUID, allowNull: false },
    last_updated_date: { type: DataTypes.DATE, allowNull: true },
    is_closed: { type: DataTypes.INTEGER, allowNull: false, defaultValue: 0 },
    fk_client_id: { type: DataTypes.UUID, allowNull: false },
    fk_parent_id: { type: DataTypes.UUID, allowNull: true },
    fk_assign_user_id: { type: DataTypes.UUID, allowNull: true },
    assign_datetime: { type: DataTypes.DATE, allowNull: true },
    is_closed_datetime: { type: DataTypes.DATE, allowNull: true },
    fk_complaint_priority: { type: DataTypes.INTEGER, allowNull: false },
  },
  opts("user_complaint")
);

export const user_complaint_log = sequelize.define(
  "user_complaint_log",
  {
    pk_complaint_log_id: { type: DataTypes.BIGINT, primaryKey: true, autoIncrement: true },
    fk_complaint_id: { type: DataTypes.BIGINT, allowNull: false },
    action_description: { type: DataTypes.STRING(1000), allowNull: false },
    fk_complaint_status_id: { type: DataTypes.BIGINT, allowNull: false },
    log_for: { type: DataTypes.INTEGER, allowNull: false },
    log_by: { type: DataTypes.UUID, allowNull: false },
    log_datetime: { type: DataTypes.DATE, allowNull: false },
  },
  opts("user_complaint_log")
);
