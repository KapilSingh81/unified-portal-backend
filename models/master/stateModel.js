import { DataTypes } from "sequelize";
import { sequelize } from "../../config/db.config.js";

export const State_Master = sequelize.define(
  "State_Master",
  {
    StateId: { type: DataTypes.INTEGER, primaryKey: true, autoIncrement: true },
    StateName: { type: DataTypes.STRING(255), allowNull: false },
    CreatedDate: { type: DataTypes.DATE, allowNull: true },
    CreatedBy: { type: DataTypes.STRING(100), allowNull: true },
    UpdatedDate: { type: DataTypes.DATE, allowNull: true },
    UpdatedBy: { type: DataTypes.STRING(100), allowNull: true },
    IsDeleted: { type: DataTypes.INTEGER, allowNull: false, defaultValue: 0 },
    StateCode: { type: DataTypes.STRING(20), allowNull: true },
    VehicleStateCode: { type: DataTypes.STRING(20), allowNull: true },
  },
  { tableName: "State_Master", freezeTableName: true, timestamps: false }
);
