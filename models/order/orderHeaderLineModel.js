import { DataTypes } from "sequelize";
import { sequelize } from "../../config/db.config.js";

const opts = (tableName) => ({ tableName, freezeTableName: true, timestamps: false });

export const order_header_master = sequelize.define(
  "order_header_master",
  {
    pk_order_header_id: { type: DataTypes.BIGINT, primaryKey: true, autoIncrement: true },
    company_id: { type: DataTypes.UUID, allowNull: false },
    po_no: { type: DataTypes.STRING(100), allowNull: false },
    order_date: { type: DataTypes.DATE, allowNull: false },
    fk_product_id: { type: DataTypes.INTEGER, allowNull: false },
    from_user_id: { type: DataTypes.UUID, allowNull: false },
    to_user_id: { type: DataTypes.UUID, allowNull: false },
    rate: { type: DataTypes.DECIMAL(18, 2), allowNull: false },
    quantity: { type: DataTypes.INTEGER, allowNull: false },
    tax: { type: DataTypes.DECIMAL(18, 2), allowNull: false },
    invoice_no: { type: DataTypes.STRING(100), allowNull: false },
    docket_no: { type: DataTypes.STRING(100), allowNull: true },
    delivery_status: { type: DataTypes.STRING(100), allowNull: true },
    remarks: { type: DataTypes.STRING(500), allowNull: false, defaultValue: "" },
    fk_sales_manager_id: { type: DataTypes.INTEGER, allowNull: true, defaultValue: 0 },
    creation_time: { type: DataTypes.DATE, allowNull: false },
    last_update_on: { type: DataTypes.DATE, allowNull: false },
    fk_parent_id: { type: DataTypes.UUID, allowNull: true },
    fk_client_id: { type: DataTypes.UUID, allowNull: true },
    auto_invoice_no: { type: DataTypes.STRING(100), allowNull: false },
    isDeleted: { type: DataTypes.INTEGER, allowNull: false, defaultValue: 0 },
  },
  opts("order_header_master")
);

export const order_line_master = sequelize.define(
  "order_line_master",
  {
    id: { type: DataTypes.BIGINT, primaryKey: true, autoIncrement: true },
    company_id: { type: DataTypes.UUID, allowNull: false },
    fk_order_header_id: { type: DataTypes.BIGINT, allowNull: false },
    order_for: { type: DataTypes.INTEGER, allowNull: false },
    fk_device_id: { type: DataTypes.BIGINT, allowNull: false },
    creation_time: { type: DataTypes.DATE, allowNull: false },
    last_update_on: { type: DataTypes.DATE, allowNull: false },
    fk_request_id: { type: DataTypes.BIGINT, allowNull: false },
    Issued_by: { type: DataTypes.UUID, allowNull: false },
    fk_device_type_id: { type: DataTypes.INTEGER, allowNull: true },
    from_user_id: { type: DataTypes.UUID, allowNull: false },
    to_user_id: { type: DataTypes.UUID, allowNull: false },
    issue_type: { type: DataTypes.STRING(50), allowNull: false },
  },
  opts("order_line_master")
);
