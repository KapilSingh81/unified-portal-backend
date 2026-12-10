import { DataTypes } from "sequelize";
import { sequelize } from "../../config/db.config.js";

export const Shipping_Address = sequelize.define(
  "Shipping_Address",
  {
    ShipingId: { type: DataTypes.BIGINT, primaryKey: true, autoIncrement: true },
    company_id: { type: DataTypes.UUID, allowNull: false },
    user_id: { type: DataTypes.UUID, allowNull: false },
    OrgName: { type: DataTypes.STRING(255), allowNull: false },
    Address: { type: DataTypes.STRING(500), allowNull: false },
    pk_city_id: { type: DataTypes.INTEGER, allowNull: false },
    pk_state_id: { type: DataTypes.INTEGER, allowNull: false },
    PinCode: { type: DataTypes.STRING(20), allowNull: false },
    IsDeleted: { type: DataTypes.INTEGER, allowNull: false, defaultValue: 0 },
    created_date: { type: DataTypes.DATE, allowNull: true },
    updated_date: { type: DataTypes.DATE, allowNull: true },
    deleted_date: { type: DataTypes.DATE, allowNull: true },
    contact_person_name: { type: DataTypes.STRING(255), allowNull: false },
    contact_person_email: { type: DataTypes.STRING(255), allowNull: false },
    contact_person_mobile: { type: DataTypes.STRING(50), allowNull: false },
    isDefault: { type: DataTypes.BOOLEAN, allowNull: false, defaultValue: false },
  },
  { tableName: "Shipping_Address", freezeTableName: true, timestamps: false }
);
