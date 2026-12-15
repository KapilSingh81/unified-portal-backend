import { DataTypes } from "sequelize";
import { sequelize } from "../../config/db.config.js";

export const Backend_Master = sequelize.define(
  "Backend_Master",
  {
    BackendId: { type: DataTypes.INTEGER, primaryKey: true, autoIncrement: true },
    BackendName: { type: DataTypes.STRING(255), allowNull: false },
    CreatedDate: { type: DataTypes.DATE, allowNull: true },
    CreatedBy: { type: DataTypes.STRING(100), allowNull: true },
    UpdatedDate: { type: DataTypes.DATE, allowNull: true },
    UpdatedBy: { type: DataTypes.STRING(100), allowNull: true },
    IsDeleted: { type: DataTypes.INTEGER, allowNull: false, defaultValue: 0 },
  },
  { tableName: "Backend_Master", freezeTableName: true, timestamps: false }
);
