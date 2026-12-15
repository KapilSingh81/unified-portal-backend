import crypto from "crypto";
import { QueryTypes } from "sequelize";
import { sequelize } from "../../config/db.config.js";
import {
  userModel,
  user_profile,
  customer_payment,
  customer_payment_history,
  customer_payment_transaction,
} from "../../models/index.js";
import { generateVoucherNo, saveUploadedAsset } from "../../utils/portalHelpers.js";

/** Shared transactional helper to record a customer_payment row with generated Voucher & Invoice No. */
export const createPaymentEntry = async ({
  companyId,
  customerId,
  customerName,
  mobileNo,
  categoryId = 0,
  paymentModeId,
  paymentModeName,
  amount,
  requestId,
  isService = 0,
  paymentInfo = {},
  createdBy,
  transaction,
}) => {
  const now = new Date();
  const mode = Number(paymentModeId);
  const voucherNo = await generateVoucherNo(mode);
  let receiptImage = null;
  if (mode === 2 && paymentInfo.image_byte) {
    receiptImage = saveUploadedAsset(paymentInfo.image_byte, "Receipt", "Receipt", ".jpg");
  }

  const payment = await customer_payment.create(
    {
      company_id: companyId,
      customer_id: customerId,
      mobile_no: mobileNo || "",
      category_id: Number(categoryId || 0),
      payment_mode_id: mode,
      payment_mode: paymentModeName || (mode === 1 ? "Online" : mode === 2 ? "Receipt" : "Credit"),
      payment_amount: Number(amount || 0),
      request_date: now,
      request_status: mode === 1 ? paymentInfo.request_status || "success" : "success",
      provider_order_id: paymentInfo.provider_order_id || null,
      payment_id: paymentInfo.payment_id || null,
      signature_id: paymentInfo.signature_id || null,
      VoucherNo: voucherNo,
      customer_name: customerName || "",
      remarks: paymentInfo.remarks || null,
      customer_request_id: Number(requestId),
      bank_name: paymentInfo.bank_name || null,
      refrence_no: paymentInfo.refrence_no || "",
      image_file: receiptImage,
      varify_status_id: 1,
      isService,
      created_by: createdBy || customerId,
      created_date: now,
      is_deleted: 0,
    },
    { transaction }
  );

  const yyyymmdd = `${now.getFullYear()}${String(now.getMonth() + 1).padStart(2, "0")}${String(now.getDate()).padStart(2, "0")}`;
  const invNo = `INV-${yyyymmdd}-${String(payment.request_id).padStart(6, "0")}`;
  await payment.update(
    { invoice_no: invNo, refrence_no: mode === 2 ? paymentInfo.refrence_no || invNo : invNo },
    { transaction }
  );
  return payment;
};

export const customerMakePayment = async ({ amount }, actor) => {
  if (!(Number(amount) > 0)) return { status: 400, message: "amount must be greater than 0" };
  const userInfo = await userModel.findOne({ where: { id: actor.userId, status: true, is_deleted: false }, raw: true });
  if (!userInfo) return { status: 404, message: "User not found" };
  const parentUser = userInfo.parentId ? await userModel.findByPk(userInfo.parentId, { raw: true }) : null;
  const parentProfile = parentUser ? await user_profile.findOne({ where: { user_id: parentUser.id }, raw: true }) : null;
  if (!parentProfile || !parentProfile.razor_pay_code) {
    return { status: 400, message: "Parent Razorpay code not configured" };
  }

  const now = new Date();
  const txId = crypto.randomUUID();
  await customer_payment_transaction.create({
    company_id: actor.companyId,
    pk_pay_transaction_id: txId,
    fk_from_customer_id: userInfo.id,
    payment_mode: "online",
    amount: Number(amount),
    payment_status: "pending",
    fk_to_customer_id: parentUser.id,
    to_razor_pay_code: parentProfile.razor_pay_code,
    created_by: userInfo.id,
    created_datetime: now,
    deleted: false,
  });

  return {
    status: 201,
    message: "Customer payment initiated",
    data: {
      transactionId: txId,
      from_razor_pay_code: parentProfile.razor_pay_code,
      parent_name: parentProfile.org_name || parentUser.first_name,
    },
  };
};

export const updateCustomerPaymentInfo = async (dto, actor) => {
  const row = await customer_payment_transaction.findOne({
    where: { pk_pay_transaction_id: dto.transactionId, ...(actor.isSuperAdmin ? {} : { company_id: actor.companyId }) },
  });
  if (!row) return { status: 404, message: "Payment transaction not found" };
  if (["success", "failed"].includes(String(row.payment_status).toLowerCase())) {
    return { status: 400, message: "Payment already finalized" };
  }
  const now = new Date();
  await row.update({
    payment_status: dto.payment_status || row.payment_status,
    gateway_name: dto.gateway_name ?? row.gateway_name,
    payment_id: dto.payment_id ?? row.payment_id,
    order_id: dto.order_id ?? row.order_id,
    gateway_status: dto.gateway_status ?? row.gateway_status,
    signature: dto.signature ?? row.signature,
    raw_response: dto.raw_response ?? row.raw_response,
    payment_posted_on: now,
  });
  return { status: 200, message: "Customer payment updated", data: { transactionId: row.pk_pay_transaction_id, payment_status: row.payment_status, payment_posted_on: now } };
};

export const generateCashReceipt = async (reqBody, actor) => {
  const mode = Number(reqBody.payment_mode_id || 1001);
  const voucherNo = await generateVoucherNo(mode);
  const now = new Date();
  const row = await customer_payment.create({
    company_id: actor.companyId,
    customer_id: reqBody.customer_id || reqBody.user_id || actor.userId,
    mobile_no: reqBody.mobile_no || "",
    category_id: Number(reqBody.category_id || 0),
    payment_mode_id: mode,
    payment_mode: reqBody.payment_mode || (mode === 1001 ? "CASH" : "ONLINE"),
    payment_amount: Number(reqBody.payment_amount || 0),
    request_date: now,
    request_status: mode === 1001 ? "success" : reqBody.request_status || "pending",
    refrence_no: reqBody.refrence_no || `201301${Date.now()}`,
    VoucherNo: voucherNo,
    customer_name: reqBody.customer_name || "",
    remarks: reqBody.remarks || null,
    created_by: reqBody.created_by || actor.userId,
    created_date: now,
    is_deleted: 0,
  });
  return { status: 201, message: "Receipt generated", data: row };
};

export const paymentDataWithFilter = async (reqBody, actor) => {
  const filters = ["is_deleted = 0", "created_date >= :fromDate", "created_date < DATEADD(DAY, 1, CAST(:toDate AS DATE))"];
  const replacements = { fromDate: reqBody.from_date, toDate: reqBody.to_date };
  if (!actor.isSuperAdmin) {
    filters.push("company_id = :companyId");
    replacements.companyId = actor.companyId;
  }
  if (reqBody.payment_mode_id) {
    filters.push("payment_mode_id = :modeId");
    replacements.modeId = Number(reqBody.payment_mode_id);
  }
  if (reqBody.category_id) {
    filters.push("category_id = :catId");
    replacements.catId = Number(reqBody.category_id);
  }
  if (reqBody.mobile_no) {
    filters.push("mobile_no = :mobile");
    replacements.mobile = reqBody.mobile_no;
  }
  if (reqBody.created_by) {
    filters.push("created_by = :createdBy");
    replacements.createdBy = reqBody.created_by;
  }
  if (reqBody.refrence_no) {
    filters.push("refrence_no = :refNo");
    replacements.refNo = reqBody.refrence_no;
  }

  const rows = await sequelize.query(
    `SELECT * FROM customer_payment WHERE ${filters.join(" AND ")} ORDER BY request_id DESC`,
    { replacements, type: QueryTypes.SELECT }
  );
  const cash = rows.filter((r) => Number(r.payment_mode_id) === 1001).reduce((s, r) => s + Number(r.payment_amount || 0), 0);
  const online = rows.filter((r) => Number(r.payment_mode_id) === 1002).reduce((s, r) => s + Number(r.payment_amount || 0), 0);
  return { cash, online, data: rows };
};

export const updateReceipt = async (reqBody, actor) => {
  const existing = await customer_payment.findOne({
    where: { request_id: Number(reqBody.request_id), ...(actor.isSuperAdmin ? {} : { company_id: actor.companyId }) },
  });
  if (!existing) return { status: 404, message: "Receipt not found" };
  const now = new Date();

  await sequelize.transaction(async (transaction) => {
    const snapshot = existing.get({ plain: true });
    delete snapshot.request_id;
    await customer_payment_history.create(snapshot, { transaction });
    await existing.update(
      {
        payment_amount: reqBody.payment_amount !== undefined ? Number(reqBody.payment_amount) : existing.payment_amount,
        ismodify: 1,
        remarks: reqBody.remarks ?? existing.remarks,
        updated_by: actor.userId,
        updated_date: now,
      },
      { transaction }
    );
  });
  return { status: 200, message: "Receipt updated", data: existing };
};
