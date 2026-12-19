import { DataTypes } from "sequelize";
import { sequelize } from "../../config/db.config.js";

export const Master_GST = sequelize.define(
  "Master_GST",
  {
    Pk_gst_id: { type: DataTypes.BIGINT, primaryKey: true, autoIncrement: true },
    GST_NAME: { type: DataTypes.STRING(100), allowNull: false },
    HSN_CODE: { type: DataTypes.STRING(50), allowNull: false },
    CGST: { type: DataTypes.DECIMAL(18, 2), allowNull: false },
    SGST: { type: DataTypes.DECIMAL(18, 2), allowNull: false },
    IGST: { type: DataTypes.DECIMAL(18, 2), allowNull: false },
    EFF_DATE: { type: DataTypes.DATE, allowNull: false },
    IsDeleted: { type: DataTypes.BOOLEAN, allowNull: false, defaultValue: false },
    deleted_date: { type: DataTypes.DATE, allowNull: true },
  },
  { tableName: "Master_GST", freezeTableName: true, timestamps: false }
);
