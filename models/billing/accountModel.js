import { DataTypes, Op } from "sequelize";
import { sequelize } from "../../config/db.config.js";

const opts = (tableName, indexes = []) => ({ tableName, freezeTableName: true, timestamps: false, indexes });
// Functions, because Sequelize writes the column name into each definition object: a shared one loses columns
const id = () => ({ type: DataTypes.UUID, primaryKey: true, defaultValue: DataTypes.UUIDV4 });
const money = (extra = {}) => ({ type: DataTypes.DECIMAL(18, 2), allowNull: false, ...extra });

/** UPI ID a seller (manufacturer, dealer, reseller) collects money on. */
export const account_upi = sequelize.define("account_upi", {
  user_id: { type: DataTypes.UUID, primaryKey: true },
  upi_id: { type: DataTypes.STRING(100), allowNull: false },
  payee_name: { type: DataTypes.STRING(100), allowNull: false },
  updated_at: { type: DataTypes.DATE, allowNull: false },
}, opts("account_upi"));

/** A buyer says "I paid this much by UPI" or "in cash". Points are added only when the seller confirms it. */
export const account_topup = sequelize.define("account_topup", {
  id: id(),
  company_id: { type: DataTypes.UUID, allowNull: false },
  buyer_id: { type: DataTypes.UUID, allowNull: false },
  seller_id: { type: DataTypes.UUID, allowNull: false },
  amount: money(),
  /** UPI: the 12-digit UTR. Cash: our own slip number, "CASH" and 8 more characters */
  utr: { type: DataTypes.STRING(12), allowNull: false },
  /** UPI ID that was paid, or "CASH" */
  upi_id: { type: DataTypes.STRING(100), allowNull: false },
  /** PENDING, APPROVED, REJECTED */
  status: { type: DataTypes.STRING(20), allowNull: false, defaultValue: "PENDING" },
  reason: { type: DataTypes.STRING(300), allowNull: true },
  created_at: { type: DataTypes.DATE, allowNull: false },
  action_at: { type: DataTypes.DATE, allowNull: true },
}, opts("account_topup", [
  // One bank payment can be used once; a rejected entry may be sent again with the right details
  { name: "UX_account_topup_utr", unique: true, fields: ["utr"], where: { status: { [Op.ne]: "REJECTED" } } },
  { name: "IX_account_topup_seller", fields: ["seller_id", "status"] },
  { name: "IX_account_topup_buyer", fields: ["buyer_id"] },
]));

/**
 * Device plan of a seller (manufacturer, dealer, reseller): what one device of a model costs for a period, for their direct buyers.
 * A plan is never changed in place: an edit closes the row (is_active = 0) and adds a new one, so old orders keep theirs.
 */
export const account_device_plan = sequelize.define("account_device_plan", {
  plan_id: { type: DataTypes.BIGINT, primaryKey: true, autoIncrement: true },
  seller_id: { type: DataTypes.UUID, allowNull: false },
  make_id: { type: DataTypes.INTEGER, allowNull: false },
  model_id: { type: DataTypes.INTEGER, allowNull: false },
  /** MONTHLY, QUARTERLY, HALF_YEARLY, ANNUAL, or CUSTOM with fixed dates */
  period: { type: DataTypes.STRING(20), allowNull: false },
  valid_from: { type: DataTypes.DATEONLY, allowNull: true },
  valid_to: { type: DataTypes.DATEONLY, allowNull: true },
  price: money(),
  is_active: { type: DataTypes.BOOLEAN, allowNull: false, defaultValue: true },
  created_at: { type: DataTypes.DATE, allowNull: false },
  closed_at: { type: DataTypes.DATE, allowNull: true },
}, opts("account_device_plan", [
  { name: "UX_account_device_plan", unique: true, fields: ["seller_id", "model_id", "period", "valid_from", "valid_to"], where: { is_active: true } },
]));

/** Device request of a buyer to their direct seller, paid with points when it is sent. */
export const account_device_request = sequelize.define("account_device_request", {
  id: id(),
  request_no: { type: DataTypes.STRING(20), allowNull: false, unique: "UX_account_device_request_no" },
  company_id: { type: DataTypes.UUID, allowNull: false },
  buyer_id: { type: DataTypes.UUID, allowNull: false },
  seller_id: { type: DataTypes.UUID, allowNull: false },
  plan_id: { type: DataTypes.BIGINT, allowNull: false, field: "product_id" },
  /** Make and model at the time of the order */
  product_name: { type: DataTypes.STRING(255), allowNull: false },
  quantity: { type: DataTypes.INTEGER, allowNull: false },
  dispatched_qty: { type: DataTypes.INTEGER, allowNull: false, defaultValue: 0 },
  rate: money(),
  gst_percent: { type: DataTypes.DECIMAL(5, 2), allowNull: false },
  taxable: money(),
  gst_amount: money(),
  total: money(),
  refunded: money({ defaultValue: 0 }),
  /** PENDING, ACCEPTED, PARTIAL (some sent), DISPATCHED, REJECTED, CANCELLED, CLOSED (some sent, rest refunded) */
  status: { type: DataTypes.STRING(20), allowNull: false, defaultValue: "PENDING" },
  remarks: { type: DataTypes.STRING(300), allowNull: true },
  reason: { type: DataTypes.STRING(300), allowNull: true },
  created_at: { type: DataTypes.DATE, allowNull: false },
  updated_at: { type: DataTypes.DATE, allowNull: false },
}, opts("account_device_request", [
  { name: "IX_account_device_request_seller", fields: ["seller_id", "status"] },
  { name: "IX_account_device_request_buyer", fields: ["buyer_id"] },
]));

/** GST rate (Master_GST) of a device plan. */
export const account_device_plan_gst = sequelize.define("account_device_plan_gst", {
  plan_id: { type: DataTypes.BIGINT, primaryKey: true },
  gst_id: { type: DataTypes.BIGINT, allowNull: false },
}, opts("account_device_plan_gst"));

const percent = () => ({ type: DataTypes.DECIMAL(5, 2), allowNull: false });
/**
 * Ship-to address and GST split of an order, copied when it is placed: later changes of the address,
 * the GST rate or the seller's state do not change it. Same state = CGST + SGST, another state = IGST.
 */
export const account_order_bill = sequelize.define("account_order_bill", {
  request_id: { type: DataTypes.UUID, primaryKey: true },
  shipping_id: { type: DataTypes.BIGINT, allowNull: false },
  ship_name: { type: DataTypes.STRING(255), allowNull: false },
  ship_address: { type: DataTypes.STRING(500), allowNull: false },
  ship_city: { type: DataTypes.STRING(255), allowNull: false },
  ship_state_id: { type: DataTypes.INTEGER, allowNull: false },
  ship_state: { type: DataTypes.STRING(255), allowNull: false },
  ship_pin: { type: DataTypes.STRING(20), allowNull: false },
  ship_contact: { type: DataTypes.STRING(255), allowNull: false },
  ship_mobile: { type: DataTypes.STRING(50), allowNull: false },
  seller_state_id: { type: DataTypes.INTEGER, allowNull: false },
  seller_state: { type: DataTypes.STRING(255), allowNull: false },
  seller_gst_no: { type: DataTypes.STRING(50), allowNull: true },
  is_intra_state: { type: DataTypes.BOOLEAN, allowNull: false },
  hsn_code: { type: DataTypes.STRING(50), allowNull: false },
  cgst_percent: percent(),
  sgst_percent: percent(),
  igst_percent: percent(),
  cgst_amount: money(),
  sgst_amount: money(),
  igst_amount: money(),
}, opts("account_order_bill"));

/** Devices sent for a request. */
export const account_device_request_item = sequelize.define("account_device_request_item", {
  id: id(),
  request_id: { type: DataTypes.UUID, allowNull: false },
  device_id: { type: DataTypes.INTEGER, allowNull: false },
  uid: { type: DataTypes.STRING(100), allowNull: false },
  imei: { type: DataTypes.STRING(100), allowNull: false },
  docket_no: { type: DataTypes.STRING(100), allowNull: true },
  dispatched_at: { type: DataTypes.DATE, allowNull: false },
}, opts("account_device_request_item", [
  { name: "UX_account_device_request_item", unique: true, fields: ["request_id", "device_id"] },
]));

/** Renewal of devices a customer already has: paid with points and in force at once. The bill is copied, like in account_order_bill. */
export const account_renewal = sequelize.define("account_renewal", {
  id: id(),
  renewal_no: { type: DataTypes.STRING(20), allowNull: false, unique: "UX_account_renewal_no" },
  company_id: { type: DataTypes.UUID, allowNull: false },
  buyer_id: { type: DataTypes.UUID, allowNull: false },
  seller_id: { type: DataTypes.UUID, allowNull: false },
  plan_id: { type: DataTypes.BIGINT, allowNull: false },
  period: { type: DataTypes.STRING(20), allowNull: false },
  /** Make and model at the time of the renewal */
  product_name: { type: DataTypes.STRING(255), allowNull: false },
  quantity: { type: DataTypes.INTEGER, allowNull: false },
  rate: money(),
  hsn_code: { type: DataTypes.STRING(50), allowNull: false },
  seller_state_id: { type: DataTypes.INTEGER, allowNull: false },
  seller_state: { type: DataTypes.STRING(255), allowNull: false },
  seller_gst_no: { type: DataTypes.STRING(50), allowNull: true },
  buyer_state_id: { type: DataTypes.INTEGER, allowNull: false },
  buyer_state: { type: DataTypes.STRING(255), allowNull: false },
  is_intra_state: { type: DataTypes.BOOLEAN, allowNull: false },
  cgst_percent: percent(),
  sgst_percent: percent(),
  igst_percent: percent(),
  cgst_amount: money(),
  sgst_amount: money(),
  igst_amount: money(),
  taxable: money(),
  gst_amount: money(),
  total: money(),
  created_at: { type: DataTypes.DATE, allowNull: false },
}, opts("account_renewal", [
  { name: "IX_account_renewal_buyer", fields: ["buyer_id"] },
  { name: "IX_account_renewal_seller", fields: ["seller_id"] },
]));

/** Devices of a renewal with the days they were renewed for. */
export const account_renewal_item = sequelize.define("account_renewal_item", {
  id: id(),
  renewal_id: { type: DataTypes.UUID, allowNull: false },
  device_id: { type: DataTypes.INTEGER, allowNull: false },
  uid: { type: DataTypes.STRING(100), allowNull: true },
  imei: { type: DataTypes.STRING(100), allowNull: true },
  /** Last day before the renewal; null = the device had no plan */
  old_valid_to: { type: DataTypes.DATEONLY, allowNull: true },
  valid_from: { type: DataTypes.DATEONLY, allowNull: false },
  valid_to: { type: DataTypes.DATEONLY, allowNull: false },
}, opts("account_renewal_item", [
  { name: "UX_account_renewal_item", unique: true, fields: ["renewal_id", "device_id"] },
  { name: "IX_account_renewal_item_device", fields: ["device_id"] },
]));
