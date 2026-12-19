import { DataTypes } from "sequelize";
import { sequelize } from "../../config/db.config.js";

export const driverFields = {
  driver_name: { label: "Driver name", length: 120, required: true },
  mobile: { label: "Mobile", length: 10, required: true },
  alternate_mobile: { label: "Alternate mobile", length: 10 },
  email: { label: "Email", length: 150 },
  date_of_birth: { label: "Date of birth", length: 0 },
  blood_group: { label: "Blood group", length: 3 },
  address: { label: "Address", length: 350 },
  city: { label: "City", length: 80 },
  state: { label: "State", length: 80 },
  pincode: { label: "PIN code", length: 6 },
  license_number: { label: "Driving licence number", length: 32, required: true },
  license_class: { label: "Licence class", length: 60 },
  issuing_authority: { label: "Issuing authority", length: 120 },
  license_issue_date: { label: "Licence issue date", length: 0 },
  license_expiry_date: { label: "Licence expiry date", length: 0, required: true },
  joining_date: { label: "Joining date", length: 0 },
  emergency_contact: { label: "Emergency contact name", length: 120 },
  emergency_relationship: { label: "Relationship", length: 60 },
  emergency_mobile: { label: "Emergency mobile", length: 10 },
  remarks: { label: "Remarks", length: 300 },
};

const columns = Object.fromEntries(Object.entries(driverFields).map(([key, field]) => [
  key, { type: field.length ? DataTypes.STRING(field.length) : DataTypes.DATEONLY, allowNull: !field.required },
]));

export const Driver = sequelize.define("Driver_Master", {
  pk_driver_id: { type: DataTypes.INTEGER, primaryKey: true, autoIncrement: true },
  company_id: { type: DataTypes.UUID, allowNull: false },
  user_id: DataTypes.UUID,
  employee_code: DataTypes.STRING(40),
  ...columns,
  is_active: { type: DataTypes.BOOLEAN, allowNull: false, defaultValue: true },
  is_deleted: { type: DataTypes.BOOLEAN, allowNull: false, defaultValue: false },
  CreatedBy: { type: DataTypes.UUID, allowNull: false },
  CreatedDate: { type: DataTypes.DATE, allowNull: false, defaultValue: DataTypes.NOW },
  UpdatedBy: DataTypes.UUID,
  UpdatedDate: DataTypes.DATE,
  DeletedBy: DataTypes.UUID,
  DeletedDate: DataTypes.DATE,
}, { tableName: "Driver_Master", timestamps: false });
