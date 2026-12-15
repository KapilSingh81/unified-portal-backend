import { DataTypes } from "sequelize";
import { sequelize } from "../../config/db.config.js";

export const Manager_Master = sequelize.define(
  "Manager_Master",
  {
    ManagerId: { type: DataTypes.INTEGER, primaryKey: true, autoIncrement: true },
    company_id: { type: DataTypes.UUID, allowNull: false },
    parent_user_id: { type: DataTypes.UUID, allowNull: true },
    ManagerName: { type: DataTypes.STRING(255), allowNull: false },
    MobileNo: { type: DataTypes.STRING(50), allowNull: false },
    Designation: { type: DataTypes.STRING(255), allowNull: false },
    CreatedDate: { type: DataTypes.DATE, allowNull: true },
    CreatedBy: { type: DataTypes.UUID, allowNull: true },
    UpdatedDate: { type: DataTypes.DATE, allowNull: true },
    UpdatedBy: { type: DataTypes.UUID, allowNull: true },
    IsDeleted: { type: DataTypes.INTEGER, allowNull: false, defaultValue: 0 },
  },
  { tableName: "Manager_Master", freezeTableName: true, timestamps: false }
);
