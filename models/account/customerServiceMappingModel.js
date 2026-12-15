import { DataTypes } from "sequelize";
import { sequelize } from "../../config/db.config.js";

export const customer_service_mapping = sequelize.define(
  "customer_service_mapping",
  {
    pk_user_service_map_id: { type: DataTypes.INTEGER, primaryKey: true, autoIncrement: true },
    company_id: { type: DataTypes.UUID, allowNull: false },
    user_id: { type: DataTypes.UUID, allowNull: false },
    fk_service_id: { type: DataTypes.INTEGER, allowNull: false },
    fk_sim_profile_id: { type: DataTypes.INTEGER, allowNull: true, defaultValue: 0 },
    created_on: { type: DataTypes.DATE, allowNull: true, defaultValue: DataTypes.NOW },
    created_by: { type: DataTypes.UUID, allowNull: false },
    deleted_on: { type: DataTypes.DATE, allowNull: true, defaultValue: DataTypes.NOW },
    deleted_by: { type: DataTypes.UUID, allowNull: true },
    is_deleted: { type: DataTypes.BOOLEAN, allowNull: true, defaultValue: false },
  },
  { tableName: "customer_service_mapping", freezeTableName: true, timestamps: false }
);
