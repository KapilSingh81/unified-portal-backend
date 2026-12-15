import { DataTypes } from "sequelize";
import { sequelize } from "../../config/db.config.js";

export const IdProofTypes = sequelize.define(
  "IdProofTypes",
  {
    Id: { type: DataTypes.INTEGER, primaryKey: true, autoIncrement: true },
    IdType: { type: DataTypes.STRING(100), allowNull: false },
    IPStatus: { type: DataTypes.INTEGER, allowNull: false, defaultValue: 1 },
    OrderNo: { type: DataTypes.INTEGER, allowNull: false, defaultValue: 0 },
  },
  { tableName: "IdProofTypes", freezeTableName: true, timestamps: false }
);
