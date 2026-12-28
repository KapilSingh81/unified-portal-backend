import { DataTypes } from "sequelize";
import { sequelize } from "../../config/db.config.js";

/**
 * Extended business profile metadata linked 1:1 with `user_master` (`user_id` UUID)
 * and scoped by `company_master` (`company_id` UUID).
 */
export const user_profile = sequelize.define(
  "user_profile",
  {
    profile_id: { type: DataTypes.UUID, primaryKey: true, defaultValue: DataTypes.UUIDV4 },
    user_id: { type: DataTypes.UUID, allowNull: false, unique: true },
    company_id: { type: DataTypes.UUID, allowNull: false },
    org_name: { type: DataTypes.STRING(255), allowNull: true },
    gst_no: { type: DataTypes.STRING(50), allowNull: true },
    pan_no: { type: DataTypes.STRING(50), allowNull: true },
    address: { type: DataTypes.STRING(500), allowNull: true },
    pk_state_id: { type: DataTypes.INTEGER, allowNull: true },
    pk_city_id: { type: DataTypes.INTEGER, allowNull: true },
    pin_code: { type: DataTypes.STRING(20), allowNull: true },
    aadhaar_no: { type: DataTypes.STRING(12), allowNull: true },
    date_of_birth: { type: DataTypes.DATEONLY, allowNull: true },
    gender: { type: DataTypes.STRING(10), allowNull: true },
    father_name: { type: DataTypes.STRING(150), allowNull: true },
    alternate_mobile: { type: DataTypes.STRING(20), allowNull: true },
    allow_ar_code: { type: DataTypes.INTEGER, allowNull: true },
    profile_image_path: { type: DataTypes.STRING(500), allowNull: true },
    portal_code1: { type: DataTypes.STRING(100), allowNull: true },
    portal_code2: { type: DataTypes.STRING(100), allowNull: true },
    rfc_code: { type: DataTypes.STRING(100), allowNull: true },
    mobile_verified: { type: DataTypes.BOOLEAN, allowNull: false, defaultValue: false },
    email_verified: { type: DataTypes.BOOLEAN, allowNull: false, defaultValue: false },
    is_support_member: { type: DataTypes.BOOLEAN, allowNull: false, defaultValue: false },
    support_group_id: { type: DataTypes.BIGINT, allowNull: true },
    razor_pay_code: { type: DataTypes.STRING(255), allowNull: true, defaultValue: "" },
    razor_pay_by: { type: DataTypes.UUID, allowNull: true },
    razor_pay_datetime: { type: DataTypes.DATE, allowNull: true },
    razor_pay_status: { type: DataTypes.BOOLEAN, allowNull: false, defaultValue: true },
    updated_by: { type: DataTypes.UUID, allowNull: true },
    updated_on: { type: DataTypes.DATE, allowNull: false, defaultValue: DataTypes.NOW },
  },
  { tableName: "user_profile", freezeTableName: true, timestamps: false }
);
