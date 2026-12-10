import { DataTypes } from "sequelize";
import { sequelize } from "../../config/db.config.js";

export const product_master = sequelize.define(
  "product_master",
  {
    ProductId: { type: DataTypes.INTEGER, primaryKey: true, autoIncrement: true },
    Product_Name: { type: DataTypes.STRING(255), allowNull: false },
    Description: { type: DataTypes.STRING(500), allowNull: true },
    CreatedDate: { type: DataTypes.DATE, allowNull: false },
    CreatedBy: { type: DataTypes.STRING(100), allowNull: false },
    UpdatedDate: { type: DataTypes.DATE, allowNull: true },
    UpdatedBy: { type: DataTypes.STRING(100), allowNull: true },
    Deleted: { type: DataTypes.INTEGER, allowNull: false, defaultValue: 0 },
  },
  { tableName: "product_master", freezeTableName: true, timestamps: false }
);

export const company_product_certificate = sequelize.define(
  "company_product_certificate",
  {
    product_cert_id: { type: DataTypes.INTEGER, primaryKey: true, autoIncrement: true },
    company_id: { type: DataTypes.UUID, allowNull: false },
    user_id: { type: DataTypes.UUID, allowNull: false },
    pk_product_id: { type: DataTypes.INTEGER, allowNull: false },
    pk_issueby_id: { type: DataTypes.INTEGER, allowNull: false },
    expiry_date1: { type: DataTypes.DATE, allowNull: true },
    expiry_date2: { type: DataTypes.DATE, allowNull: true },
    certificate1_name: { type: DataTypes.BLOB, allowNull: true },
    certificate1_path: { type: DataTypes.STRING(500), allowNull: true },
    certificate2_name: { type: DataTypes.BLOB, allowNull: true },
    certificate2_path: { type: DataTypes.STRING(500), allowNull: true },
    CreatedDate: { type: DataTypes.DATE, allowNull: false },
    CreatedBy: { type: DataTypes.UUID, allowNull: false },
    UpdatedDate: { type: DataTypes.DATE, allowNull: true },
    UpdatedBy: { type: DataTypes.UUID, allowNull: true },
    Activated: { type: DataTypes.INTEGER, allowNull: false, defaultValue: 1 },
    Deleted: { type: DataTypes.INTEGER, allowNull: false, defaultValue: 0 },
    from_date1: { type: DataTypes.DATE, allowNull: true },
    from_date2: { type: DataTypes.DATE, allowNull: true },
  },
  { tableName: "company_product_certificate", freezeTableName: true, timestamps: false }
);
