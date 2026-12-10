import { DataTypes } from "sequelize";
import { sequelize } from "../../config/db.config.js";

export const master_sim_profile = sequelize.define(
  "master_sim_profile",
  {
    pk_sim_profile_id: { type: DataTypes.INTEGER, primaryKey: true, autoIncrement: true },
    sim_profile_name: { type: DataTypes.STRING(255), allowNull: false },
    first_sim_profile: { type: DataTypes.STRING(255), allowNull: false },
    second_sim_profile: { type: DataTypes.STRING(255), allowNull: false },
    third_sim_profile: { type: DataTypes.STRING(255), allowNull: true },
    CreatedBy: { type: DataTypes.UUID, allowNull: true },
    UpdatedBy: { type: DataTypes.UUID, allowNull: true },
    DeletedBy: { type: DataTypes.UUID, allowNull: true },
    CreatedDate: { type: DataTypes.DATE, allowNull: false },
    UpdatedDate: { type: DataTypes.DATE, allowNull: true },
    DeletedDate: { type: DataTypes.DATE, allowNull: true },
    Deleted: { type: DataTypes.BOOLEAN, allowNull: true, defaultValue: false },
  },
  { tableName: "master_sim_profile", freezeTableName: true, timestamps: false }
);
