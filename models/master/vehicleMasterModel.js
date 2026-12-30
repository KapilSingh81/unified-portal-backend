import { DataTypes } from "sequelize";
import { sequelize } from "../../config/db.config.js";

/**
 * Vehicle master — only the fields needed to identify a vehicle, its owner and
 * its renewal dates. Full RC-lookup payloads are intentionally not stored here.
 */
export const master_vehicle = sequelize.define(
  "master_vehicle",
  {
    pk_vehicle_id: { type: DataTypes.INTEGER, primaryKey: true, autoIncrement: true },
    company_id: { type: DataTypes.UUID, allowNull: false },
    /* Customer (portal user) the vehicle belongs to. Nullable only for rows created before customer-wise vehicles. */
    user_id: { type: DataTypes.UUID, allowNull: true },

    /* Vehicle details */
    reg_no: { type: DataTypes.STRING(15), allowNull: false },
    vehicle_class: { type: DataTypes.STRING(100), allowNull: false },
    chassis_no: { type: DataTypes.STRING(30), allowNull: false },
    engine_no: { type: DataTypes.STRING(30), allowNull: false },
    manufacturer_name: { type: DataTypes.STRING(150), allowNull: false },
    model: { type: DataTypes.STRING(150), allowNull: false },
    fuel_type: { type: DataTypes.STRING(30), allowNull: false },
    vehicle_colour: { type: DataTypes.STRING(50), allowNull: true },
    reg_date: { type: DataTypes.DATEONLY, allowNull: false },
    rto_code: { type: DataTypes.STRING(10), allowNull: true },
    /* State_Master.StateId (column added by sql/device/add-vehicle-master-state.sql) */
    fk_state_id: { type: DataTypes.INTEGER, allowNull: true },
    is_commercial: { type: DataTypes.BOOLEAN, allowNull: false, defaultValue: false },
    /* km/h; null = no overspeed alerts (column added by sql/device/add-vehicle-overspeed-limit.sql) */
    overspeed_limit: { type: DataTypes.INTEGER, allowNull: true },

    /* Owner details */
    owner_name: { type: DataTypes.STRING(150), allowNull: false },
    owner_father_name: { type: DataTypes.STRING(150), allowNull: true },
    owner_mobile: { type: DataTypes.STRING(15), allowNull: true },
    owner_address: { type: DataTypes.STRING(500), allowNull: true },

    /* Expiry details */
    rc_expiry_date: { type: DataTypes.DATEONLY, allowNull: false },
    tax_upto: { type: DataTypes.DATEONLY, allowNull: true },
    insurance_company: { type: DataTypes.STRING(150), allowNull: true },
    insurance_policy_no: { type: DataTypes.STRING(50), allowNull: true },
    insurance_upto: { type: DataTypes.DATEONLY, allowNull: false },
    pucc_upto: { type: DataTypes.DATEONLY, allowNull: true },
    fitness_upto: { type: DataTypes.DATEONLY, allowNull: true },
    permit_upto: { type: DataTypes.DATEONLY, allowNull: true },

    CreatedDate: { type: DataTypes.DATE, allowNull: false, defaultValue: DataTypes.NOW },
    CreatedBy: { type: DataTypes.UUID, allowNull: true },
    UpdatedDate: { type: DataTypes.DATE, allowNull: false, defaultValue: DataTypes.NOW },
    UpdatedBy: { type: DataTypes.UUID, allowNull: true },
    is_deleted: { type: DataTypes.BOOLEAN, allowNull: false, defaultValue: false },
  },
  {
    tableName: "master_vehicle",
    freezeTableName: true,
    timestamps: false,
    // IX_master_vehicle_user (user_id) is created by sql/device/add-vehicle-master-customer.sql
    indexes: [{ name: "IX_master_vehicle_company_reg", fields: ["company_id", "reg_no"] }],
  }
);
