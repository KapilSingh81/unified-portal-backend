import { DataTypes } from "sequelize";
import { sequelize } from "../../config/db.config.js";

export const authority_Master = sequelize.define(
  "authority_Master",
  {
    authority_Id: { type: DataTypes.INTEGER, primaryKey: true, autoIncrement: true },
    authority_Name: { type: DataTypes.STRING(255), allowNull: false },
    CreatedDate: { type: DataTypes.DATE, allowNull: false },
    CreatedBy: { type: DataTypes.STRING(100), allowNull: false },
    UpdatedDate: { type: DataTypes.DATE, allowNull: true },
    UpdatedBy: { type: DataTypes.STRING(100), allowNull: true },
    Activated: { type: DataTypes.INTEGER, allowNull: false, defaultValue: 1 },
    Deleted: { type: DataTypes.INTEGER, allowNull: false, defaultValue: 0 },
    pk_state_id: { type: DataTypes.INTEGER, allowNull: true },
    pk_city_id: { type: DataTypes.INTEGER, allowNull: true },
  },
  { tableName: "authority_Master", freezeTableName: true, timestamps: false }
);

export const authority_plan_Master = sequelize.define(
  "authority_plan_Master",
  {
    pk_plan_id: { type: DataTypes.BIGINT, primaryKey: true, autoIncrement: true },
    fk_authority_Id: { type: DataTypes.INTEGER, allowNull: false },
    plan_name: { type: DataTypes.STRING(255), allowNull: false },
    plan_description: { type: DataTypes.STRING(500), allowNull: false },
    validity_in_days: { type: DataTypes.INTEGER, allowNull: false },
    plan_rate: { type: DataTypes.DECIMAL(18, 2), allowNull: false },
    CreatedDate: { type: DataTypes.DATE, allowNull: true },
    CreatedBy: { type: DataTypes.STRING(100), allowNull: true },
    UpdatedDate: { type: DataTypes.DATE, allowNull: true },
    UpdatedBy: { type: DataTypes.STRING(100), allowNull: true },
    IsDeleted: { type: DataTypes.INTEGER, allowNull: false, defaultValue: 0 },
    IsActive: { type: DataTypes.INTEGER, allowNull: false, defaultValue: 1 },
  },
  { tableName: "authority_plan_Master", freezeTableName: true, timestamps: false }
);
