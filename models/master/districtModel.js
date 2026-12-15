import { DataTypes } from "sequelize";
import { sequelize } from "../../config/db.config.js";

export const district_master = sequelize.define(
  "district_master",
  {
    district_id: { type: DataTypes.INTEGER, primaryKey: true, autoIncrement: true },
    district_name: { type: DataTypes.STRING(255), allowNull: false },
    pk_state_id: { type: DataTypes.INTEGER, allowNull: false },
    status_id: { type: DataTypes.INTEGER, allowNull: false, defaultValue: 1 },
  },
  { tableName: "district_master", freezeTableName: true, timestamps: false }
);
