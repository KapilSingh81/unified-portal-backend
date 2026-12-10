import { DataTypes } from "sequelize";
import { sequelize } from "../../config/db.config.js";

const opts = (tableName) => ({ tableName, freezeTableName: true, timestamps: false });

export const user_device_request = sequelize.define(
  "user_device_request",
  {
    pk_device_request_id: { type: DataTypes.BIGINT, primaryKey: true, autoIncrement: true },
    company_id: { type: DataTypes.UUID, allowNull: false },
    fk_service_id: { type: DataTypes.BIGINT, allowNull: false },
    fk_client_id: { type: DataTypes.UUID, allowNull: false },
    fk_parent_id: { type: DataTypes.UUID, allowNull: true },
    created_date: { type: DataTypes.DATE, allowNull: false },
    created_by: { type: DataTypes.UUID, allowNull: false },
    last_updated_by: { type: DataTypes.UUID, allowNull: false },
    last_updated_date: { type: DataTypes.DATE, allowNull: false },
    net_request: { type: DataTypes.INTEGER, allowNull: false },
    fk_request_status_id: { type: DataTypes.INTEGER, allowNull: false },
    fk_payment_status_id: { type: DataTypes.BIGINT, allowNull: false },
    payment_id: { type: DataTypes.STRING(100), allowNull: true },
    Remarks: { type: DataTypes.STRING(500), allowNull: true },
    item_rate: { type: DataTypes.DECIMAL(18, 2), allowNull: false },
    amount: { type: DataTypes.DECIMAL(18, 2), allowNull: false },
    cgst: { type: DataTypes.DECIMAL(18, 2), allowNull: false },
    sgst: { type: DataTypes.DECIMAL(18, 2), allowNull: false },
    igst: { type: DataTypes.DECIMAL(18, 2), allowNull: false },
    tax: { type: DataTypes.DECIMAL(18, 2), allowNull: false },
    net_amount: { type: DataTypes.DECIMAL(18, 2), allowNull: false },
    rounding: { type: DataTypes.DECIMAL(18, 2), allowNull: false },
    bill_amount: { type: DataTypes.DECIMAL(18, 2), allowNull: false },
    cgst_per: { type: DataTypes.DECIMAL(18, 2), allowNull: false },
    sgst_per: { type: DataTypes.DECIMAL(18, 2), allowNull: false },
    igst_per: { type: DataTypes.DECIMAL(18, 2), allowNull: false },
    invoice_remarks: { type: DataTypes.STRING(500), allowNull: true },
    isIntraGST: { type: DataTypes.INTEGER, allowNull: false },
    tally_refrence_no: { type: DataTypes.STRING(100), allowNull: true },
  },
  opts("user_device_request")
);

export const user_device_sub_request = sequelize.define(
  "user_device_sub_request",
  {
    pk_device_request_subid: { type: DataTypes.BIGINT, primaryKey: true, autoIncrement: true },
    fk_device_id: { type: DataTypes.INTEGER, allowNull: false },
    fk_service_id: { type: DataTypes.BIGINT, allowNull: false },
    creation_date: { type: DataTypes.DATE, allowNull: false },
    fk_device_request_id: { type: DataTypes.BIGINT, allowNull: false },
  },
  opts("user_device_sub_request")
);

export const user_service_transaction = sequelize.define(
  "user_service_transaction",
  {
    transaction_id: { type: DataTypes.BIGINT, primaryKey: true, autoIncrement: true },
    fk_service_id: { type: DataTypes.BIGINT, allowNull: false },
    old_status_id: { type: DataTypes.INTEGER, allowNull: false },
    new_status_id: { type: DataTypes.INTEGER, allowNull: false },
    log_date: { type: DataTypes.DATE, allowNull: false },
    log_by: { type: DataTypes.UUID, allowNull: false },
    service_type_id: { type: DataTypes.INTEGER, allowNull: false },
    Remarks: { type: DataTypes.STRING(500), allowNull: false, defaultValue: "" },
  },
  opts("user_service_transaction")
);
