import { DataTypes } from "sequelize";
import { sequelize } from "../../config/db.config.js";

const opts = (tableName) => ({ tableName, freezeTableName: true, timestamps: false });

export const customer_invoices = sequelize.define(
  "customer_invoices",
  {
    invoice_id: { type: DataTypes.BIGINT, primaryKey: true, autoIncrement: true },
    company_id: { type: DataTypes.UUID, allowNull: false },
    customer_id: { type: DataTypes.UUID, allowNull: false },
    invoice_date: { type: DataTypes.DATE, allowNull: false },
    gross_amount: { type: DataTypes.DECIMAL(18, 2), allowNull: false },
    total_discount: { type: DataTypes.DECIMAL(18, 2), allowNull: false },
    total_amount: { type: DataTypes.DECIMAL(18, 2), allowNull: false },
    cgst_amount: { type: DataTypes.DECIMAL(18, 2), allowNull: false },
    sgst_amount: { type: DataTypes.DECIMAL(18, 2), allowNull: false },
    igst_amount: { type: DataTypes.DECIMAL(18, 2), allowNull: false },
    total_tax_amount: { type: DataTypes.DECIMAL(18, 2), allowNull: false },
    net_amount: { type: DataTypes.DECIMAL(18, 2), allowNull: false },
    is_intra_state: { type: DataTypes.BOOLEAN, allowNull: false },
    created_date: { type: DataTypes.DATE, allowNull: false },
    created_by: { type: DataTypes.UUID, allowNull: false },
    invoice_discount: { type: DataTypes.DECIMAL(18, 2), allowNull: false },
    final_amount: { type: DataTypes.DECIMAL(18, 2), allowNull: false },
    customer_state_id: { type: DataTypes.INTEGER, allowNull: true },
    invoice_no: { type: DataTypes.STRING(100), allowNull: false },
    shipping_id: { type: DataTypes.BIGINT, allowNull: false },
  },
  opts("customer_invoices")
);

export const customer_invoices_details = sequelize.define(
  "customer_invoices_details",
  {
    item_id: { type: DataTypes.BIGINT, primaryKey: true, autoIncrement: true },
    invoice_id: { type: DataTypes.BIGINT, allowNull: false },
    product_id: { type: DataTypes.BIGINT, allowNull: false },
    quantity: { type: DataTypes.DECIMAL(18, 2), allowNull: false },
    unit_price: { type: DataTypes.DECIMAL(18, 2), allowNull: false },
    net_amt: { type: DataTypes.DECIMAL(18, 2), allowNull: false },
    discount_pct: { type: DataTypes.DECIMAL(18, 2), allowNull: false },
    discount_amt: { type: DataTypes.DECIMAL(18, 2), allowNull: false },
    taxable_value: { type: DataTypes.DECIMAL(18, 2), allowNull: false },
    cgst_pct: { type: DataTypes.DECIMAL(18, 2), allowNull: false },
    cgst_amt: { type: DataTypes.DECIMAL(18, 2), allowNull: false },
    sgst_pct: { type: DataTypes.DECIMAL(18, 2), allowNull: false },
    sgst_amt: { type: DataTypes.DECIMAL(18, 2), allowNull: false },
    igst_pct: { type: DataTypes.DECIMAL(18, 2), allowNull: false },
    igst_amt: { type: DataTypes.DECIMAL(18, 2), allowNull: false },
    total_item_amt: { type: DataTypes.DECIMAL(18, 2), allowNull: false },
    hsn_code: { type: DataTypes.STRING(50), allowNull: false },
    fk_gst_id: { type: DataTypes.BIGINT, allowNull: false },
    created_date: { type: DataTypes.DATE, allowNull: false },
    created_by: { type: DataTypes.UUID, allowNull: false },
  },
  opts("customer_invoices_details")
);

export const customer_invoices_products = sequelize.define(
  "customer_invoices_products",
  {
    customer_product_id: { type: DataTypes.BIGINT, primaryKey: true, autoIncrement: true },
    invoice_id: { type: DataTypes.BIGINT, allowNull: false },
    customer_id: { type: DataTypes.UUID, allowNull: false },
    product_id: { type: DataTypes.BIGINT, allowNull: false },
  },
  opts("customer_invoices_products")
);
