import { DataTypes } from "sequelize";
import { sequelize } from "../../config/db.config.js";

export const RTO_Master = sequelize.define(
  "RTO_Master",
  {
    RTOId: { type: DataTypes.INTEGER, primaryKey: true, autoIncrement: true },
    RTOCode: { type: DataTypes.STRING(50), allowNull: false },
    RTOName: { type: DataTypes.STRING(255), allowNull: false },
    CreatedDate: { type: DataTypes.DATE, allowNull: true },
    CreatedBy: { type: DataTypes.STRING(100), allowNull: true },
    UpdatedDate: { type: DataTypes.DATE, allowNull: true },
    UpdatedBy: { type: DataTypes.STRING(100), allowNull: true },
    IsDeleted: { type: DataTypes.INTEGER, allowNull: false, defaultValue: 0 },
    pk_StateId: { type: DataTypes.INTEGER, allowNull: false },
  },
  { tableName: "RTO_Master", freezeTableName: true, timestamps: false }
);
