import { DataTypes } from "sequelize";
import { sequelize } from "../../config/db.config.js";

export const store_device_category = sequelize.define(
  "store_device_category",
  {
    pk_device_category_id: { type: DataTypes.BIGINT, primaryKey: true, autoIncrement: true },
    device_category_name: { type: DataTypes.STRING(255), allowNull: false },
    created_date: { type: DataTypes.DATE, allowNull: true },
    updated_date: { type: DataTypes.DATE, allowNull: true },
    deleted_date: { type: DataTypes.DATE, allowNull: true },
    IsDeleted: { type: DataTypes.INTEGER, allowNull: false, defaultValue: 0 },
  },
  { tableName: "store_device_category", freezeTableName: true, timestamps: false }
);

export const store_device_subcategory = sequelize.define(
  "store_device_subcategory",
  {
    pk_device_subcategory_id: { type: DataTypes.BIGINT, primaryKey: true, autoIncrement: true },
    fk_device_category_id: { type: DataTypes.BIGINT, allowNull: false },
    device_subcategory_name: { type: DataTypes.STRING(255), allowNull: false },
    created_date: { type: DataTypes.DATE, allowNull: true },
    updated_date: { type: DataTypes.DATE, allowNull: true },
    deleted_date: { type: DataTypes.DATE, allowNull: true },
    IsDeleted: { type: DataTypes.INTEGER, allowNull: false, defaultValue: 0 },
    isState: { type: DataTypes.BOOLEAN, allowNull: false, defaultValue: false },
    isPlan: { type: DataTypes.BOOLEAN, allowNull: false, defaultValue: false },
    fk_gst_id: { type: DataTypes.BIGINT, allowNull: false },
    device_price: { type: DataTypes.DECIMAL(18, 2), allowNull: false, defaultValue: 0 },
  },
  { tableName: "store_device_subcategory", freezeTableName: true, timestamps: false }
);
