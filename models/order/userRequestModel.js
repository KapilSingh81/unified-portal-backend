import { DataTypes } from "sequelize";
import { sequelize } from "../../config/db.config.js";

const opts = (tableName) => ({ tableName, freezeTableName: true, timestamps: false });

export const user_request = sequelize.define(
  "user_request",
  {
    pk_request_id: { type: DataTypes.BIGINT, primaryKey: true, autoIncrement: true },
    company_id: { type: DataTypes.UUID, allowNull: false },
    fk_category_id: { type: DataTypes.BIGINT, allowNull: false },
    fk_subcategory_id: { type: DataTypes.BIGINT, allowNull: false },
    fk_plan_id: { type: DataTypes.BIGINT, allowNull: false },
    request_qty: { type: DataTypes.INTEGER, allowNull: false },
    Remarks: { type: DataTypes.STRING(500), allowNull: false, defaultValue: "" },
    created_date: { type: DataTypes.DATE, allowNull: false },
    created_by: { type: DataTypes.UUID, allowNull: false },
    request_status: { type: DataTypes.INTEGER, allowNull: false },
    fk_state_id: { type: DataTypes.INTEGER, allowNull: false },
    parent_id: { type: DataTypes.UUID, allowNull: true },
    fk_shiping_id: { type: DataTypes.BIGINT, allowNull: false },
    fk_payment_mode_id: { type: DataTypes.BIGINT, allowNull: false },
    item_rate: { type: DataTypes.DECIMAL(18, 2), allowNull: false },
    amount: { type: DataTypes.DECIMAL(18, 2), allowNull: false },
    cgst: { type: DataTypes.DECIMAL(18, 2), allowNull: false },
    sgst: { type: DataTypes.DECIMAL(18, 2), allowNull: false },
    igst: { type: DataTypes.DECIMAL(18, 2), allowNull: false },
    tax: { type: DataTypes.DECIMAL(18, 2), allowNull: false },
    net_amount: { type: DataTypes.DECIMAL(18, 2), allowNull: false },
    rounding: { type: DataTypes.DECIMAL(18, 2), allowNull: false },
    bill_amount: { type: DataTypes.DECIMAL(18, 2), allowNull: false },
    fk_payment_status_id: { type: DataTypes.BIGINT, allowNull: false },
  },
  opts("user_request")
);

export const user_request_transaction = sequelize.define(
  "user_request_transaction",
  {
    transaction_id: { type: DataTypes.BIGINT, primaryKey: true, autoIncrement: true },
    fk_request_id: { type: DataTypes.BIGINT, allowNull: false },
    old_status_id: { type: DataTypes.INTEGER, allowNull: false },
    new_status_id: { type: DataTypes.INTEGER, allowNull: false },
    log_date: { type: DataTypes.DATE, allowNull: false },
    log_by: { type: DataTypes.UUID, allowNull: false },
    transaction_type_id: { type: DataTypes.INTEGER, allowNull: false },
    Remarks: { type: DataTypes.STRING(500), allowNull: false, defaultValue: "" },
  },
  opts("user_request_transaction")
);
