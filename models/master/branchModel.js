import { DataTypes } from "sequelize";
import { sequelize } from "../../config/db.config.js";

export const master_branch = sequelize.define(
  "master_branch",
  {
    pk_branch_id: { type: DataTypes.INTEGER, primaryKey: true, autoIncrement: true },
    company_id: { type: DataTypes.UUID, allowNull: false },
    branch_name: { type: DataTypes.STRING(255), allowNull: false },
    short_name: { type: DataTypes.STRING(100), allowNull: false },
    created_by: { type: DataTypes.UUID, allowNull: false },
    created_date: { type: DataTypes.DATE, allowNull: false },
    update_by: { type: DataTypes.UUID, allowNull: false },
    update_date: { type: DataTypes.DATE, allowNull: false },
    deleted: { type: DataTypes.BOOLEAN, allowNull: false, defaultValue: false },
  },
  { tableName: "master_branch", freezeTableName: true, timestamps: false }
);
