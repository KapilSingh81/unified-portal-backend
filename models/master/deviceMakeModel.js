import { DataTypes } from "sequelize";
import { sequelize } from "../../config/db.config.js";

export const master_device_make = sequelize.define(
  "master_device_make",
  {
    pk_device_make_id: { type: DataTypes.INTEGER, primaryKey: true, autoIncrement: true },
    device_make_name: { type: DataTypes.STRING(255), allowNull: false },
    CreatedDate: { type: DataTypes.DATE, allowNull: false, defaultValue: DataTypes.NOW },
    CreatedBy: { type: DataTypes.UUID, allowNull: true },
    UpdatedDate: { type: DataTypes.DATE, allowNull: false, defaultValue: DataTypes.NOW },
    UpdatedBy: { type: DataTypes.UUID, allowNull: true },
    is_deleted: { type: DataTypes.BOOLEAN, allowNull: false, defaultValue: false },
  },
  { tableName: "master_device_make", freezeTableName: true, timestamps: false }
);

export const master_device_make_model = sequelize.define(
  "master_device_make_model",
  {
    pk_device_model_id: { type: DataTypes.INTEGER, primaryKey: true, autoIncrement: true },
    fk_device_make_id: { type: DataTypes.INTEGER, allowNull: false },
    device_model_name: { type: DataTypes.STRING(255), allowNull: false },
    CreatedDate: { type: DataTypes.DATE, allowNull: false, defaultValue: DataTypes.NOW },
    CreatedBy: { type: DataTypes.UUID, allowNull: true },
    UpdatedDate: { type: DataTypes.DATE, allowNull: false, defaultValue: DataTypes.NOW },
    UpdatedBy: { type: DataTypes.UUID, allowNull: true },
    is_deleted: { type: DataTypes.BOOLEAN, allowNull: false, defaultValue: false },
  },
  { tableName: "master_device_make_model", freezeTableName: true, timestamps: false }
);

master_device_make_model.belongsTo(master_device_make, {
  as: "make",
  foreignKey: "fk_device_make_id",
  constraints: false,
});
