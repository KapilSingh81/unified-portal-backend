import { DataTypes } from "sequelize";
import { sequelize } from "../../config/db.config.js";

const opts = (tableName) => ({ tableName, freezeTableName: true, timestamps: false });

export const device_activation_request = sequelize.define(
  "device_activation_request",
  {
    id: { type: DataTypes.BIGINT, primaryKey: true, autoIncrement: true },
    company_id: { type: DataTypes.UUID, allowNull: false },
    user_id: { type: DataTypes.UUID, allowNull: false },
    fk_device_id: { type: DataTypes.BIGINT, allowNull: false },
    fk_state_id: { type: DataTypes.INTEGER, allowNull: false },
    fk_rto_id: { type: DataTypes.INTEGER, allowNull: false },
    fk_state_backend_map: { type: DataTypes.INTEGER, allowNull: false },
    permit_holder_name: { type: DataTypes.STRING(255), allowNull: false },
    permit_holder_mobile: { type: DataTypes.STRING(50), allowNull: false },
    permit_holder_address: { type: DataTypes.STRING(500), allowNull: false },
    permit_holder_aadhar: { type: DataTypes.STRING(50), allowNull: false },
    fk_registration_type: { type: DataTypes.INTEGER, allowNull: false },
    vehicle_no: { type: DataTypes.STRING(100), allowNull: false },
    vehicle_mfg_year: { type: DataTypes.INTEGER, allowNull: false },
    vehicle_chassis_no: { type: DataTypes.STRING(100), allowNull: true },
    vehicle_engine_no: { type: DataTypes.STRING(100), allowNull: true },
    vehicle_make: { type: DataTypes.STRING(100), allowNull: true },
    vehicle_model: { type: DataTypes.STRING(100), allowNull: true },
    rc_document: { type: DataTypes.STRING(500), allowNull: true },
    fk_created_by: { type: DataTypes.UUID, allowNull: true },
    aadhar_document: { type: DataTypes.STRING(500), allowNull: true },
    creation_time: { type: DataTypes.DATE, allowNull: false },
    last_update_on: { type: DataTypes.DATE, allowNull: false },
    fk_owner_id: { type: DataTypes.UUID, allowNull: true },
  },
  opts("device_activation_request")
);

export const device_activation_request_status = sequelize.define(
  "device_activation_request_status",
  {
    id: { type: DataTypes.BIGINT, primaryKey: true, autoIncrement: true },
    fk_ar_id: { type: DataTypes.BIGINT, allowNull: false },
    fk_status: { type: DataTypes.INTEGER, allowNull: false },
    comment: { type: DataTypes.STRING(1000), allowNull: true },
    creation_time: { type: DataTypes.DATE, allowNull: false },
    last_update_time: { type: DataTypes.DATE, allowNull: false },
  },
  opts("device_activation_request_status")
);

export const registration_type_master = sequelize.define(
  "registration_type_master",
  {
    pk_reg_type_id: { type: DataTypes.INTEGER, primaryKey: true, autoIncrement: true },
    reg_type_name: { type: DataTypes.STRING(255), allowNull: false },
  },
  opts("registration_type_master")
);

export const ar_certificate = sequelize.define(
  "ar_certificate",
  {
    id: { type: DataTypes.BIGINT, primaryKey: true, autoIncrement: true },
    fk_ar_id: { type: DataTypes.BIGINT, allowNull: false },
    backend_certificate: { type: DataTypes.STRING(500), allowNull: true },
    authority_certificate: { type: DataTypes.STRING(500), allowNull: true },
    creation_time: { type: DataTypes.DATE, allowNull: false },
    last_update_on: { type: DataTypes.DATE, allowNull: false },
  },
  opts("ar_certificate")
);

export const oem_fitment_certificate_details = sequelize.define(
  "oem_fitment_certificate_details",
  {
    id: { type: DataTypes.BIGINT, primaryKey: true, autoIncrement: true },
    fk_ar_id: { type: DataTypes.BIGINT, allowNull: false },
    calibration_date: { type: DataTypes.DATE, allowNull: true },
    recalibration: { type: DataTypes.DATE, allowNull: true },
    panic_count: { type: DataTypes.INTEGER, allowNull: true },
    invoice_no: { type: DataTypes.STRING(100), allowNull: true },
    invoice_date: { type: DataTypes.DATE, allowNull: true },
    device_image: { type: DataTypes.STRING(500), allowNull: true },
    vehicle_image: { type: DataTypes.STRING(500), allowNull: true },
    fitment_image: { type: DataTypes.STRING(500), allowNull: true },
    creation_time: { type: DataTypes.DATE, allowNull: false },
    last_update_time: { type: DataTypes.DATE, allowNull: false },
    Installation_date: { type: DataTypes.DATE, allowNull: true },
    type_tac_no: { type: DataTypes.STRING(100), allowNull: true },
  },
  opts("oem_fitment_certificate_details")
);
