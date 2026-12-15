import { QueryTypes } from "sequelize";
import { sequelize } from "../../config/db.config.js";
import {
  userModel,
  user_profile,
  user_request,
  user_request_transaction,
  customer_payment,
  store_device_subcategory,
  Master_GST,
  Shipping_Address,
} from "../../models/index.js";
import { createPaymentEntry } from "./customerPaymentService.js";

const UPLOAD_BASE_URL = process.env.UPLOAD_BASE_URL || "/Uploads";

export const generateOrderRequest = async (reqBody, actor, v3 = false) => {
  const createdBy = reqBody.created_by || actor.userId;
  const user = await userModel.findOne({ where: { id: createdBy, status: true, is_deleted: false }, raw: true });
  if (!user) return { status: 404, message: "Active user not found" };

  const now = new Date();
  const data = await sequelize.transaction(async (transaction) => {
    const order = await user_request.create(
      {
        company_id: user.company_id,
        fk_category_id: Number(reqBody.fk_category_id || 0),
        fk_subcategory_id: Number(reqBody.fk_subcategory_id || 0),
        fk_plan_id: Number(reqBody.fk_plan_id || 0),
        request_qty: Number(reqBody.request_qty || 0),
        Remarks: reqBody.Remarks || "",
        created_date: now,
        created_by: createdBy,
        request_status: 1,
        fk_state_id: Number(reqBody.fk_state_id || 0),
        parent_id: user.parentId || reqBody.parent_id || null,
        fk_shiping_id: Number(reqBody.fk_shiping_id || 0),
        fk_payment_mode_id: Number(reqBody.fk_payment_mode_id || 1),
        item_rate: Number(reqBody.item_rate || 0),
        amount: Number(reqBody.amount || 0),
        cgst: Number(reqBody.cgst || 0),
        sgst: Number(reqBody.sgst || 0),
        igst: Number(reqBody.igst || 0),
        tax: Number(reqBody.tax || 0),
        net_amount: Number(reqBody.net_amount || 0),
        rounding: Number(reqBody.rounding || 0),
        bill_amount: Number(reqBody.bill_amount || 0),
        fk_payment_status_id: 1,
      },
      { transaction }
    );

    if (!v3 && reqBody.fk_payment_mode_id) {
      await createPaymentEntry({
        companyId: user.company_id,
        customerId: createdBy,
        customerName: user.first_name,
        mobileNo: user.contact,
        categoryId: reqBody.fk_category_id,
        paymentModeId: reqBody.fk_payment_mode_id,
        amount: reqBody.bill_amount || reqBody.net_amount || 0,
        requestId: order.pk_request_id,
        isService: 0,
        paymentInfo: reqBody.paymentInfo || {},
        createdBy: actor.userId,
        transaction,
      });
    }
    return order;
  });

  return { status: 201, message: "Order request created successfully", data };
};

export const generateOrderInvoiceV3 = async (reqBody, actor) => {
  const existing = await user_request.findOne({
    where: { pk_request_id: Number(reqBody.pk_request_id), ...(actor.isSuperAdmin ? {} : { company_id: actor.companyId }) },
  });
  if (!existing) return { status: 404, message: "Order request not found" };
  await existing.update({
    item_rate: Number(reqBody.item_rate ?? existing.item_rate),
    amount: Number(reqBody.amount ?? existing.amount),
    cgst: Number(reqBody.cgst ?? existing.cgst),
    sgst: Number(reqBody.sgst ?? existing.sgst),
    igst: Number(reqBody.igst ?? existing.igst),
    tax: Number(reqBody.tax ?? existing.tax),
    net_amount: Number(reqBody.net_amount ?? existing.net_amount),
    rounding: Number(reqBody.rounding ?? existing.rounding),
    bill_amount: Number(reqBody.bill_amount ?? existing.bill_amount),
    request_status: 1,
    fk_payment_status_id: 1,
  });
  return { status: 200, message: "Order invoice updated (V3)", data: existing };
};

export const generateOrderInvoicePaymentV3 = async (reqBody, actor) => {
  const existing = await user_request.findOne({
    where: { pk_request_id: Number(reqBody.pk_request_id), ...(actor.isSuperAdmin ? {} : { company_id: actor.companyId }) },
  });
  if (!existing) return { status: 404, message: "Order request not found" };
  const user = await userModel.findByPk(existing.created_by, { raw: true });

  const payment = await sequelize.transaction(async (transaction) => {
    await existing.update({ fk_payment_mode_id: Number(reqBody.fk_payment_mode_id || existing.fk_payment_mode_id) }, { transaction });
    return createPaymentEntry({
      companyId: existing.company_id,
      customerId: existing.created_by,
      customerName: user?.first_name || "",
      mobileNo: user?.contact || "",
      categoryId: existing.fk_category_id,
      paymentModeId: reqBody.fk_payment_mode_id || 1,
      amount: reqBody.amount || existing.bill_amount,
      requestId: existing.pk_request_id,
      isService: 0,
      paymentInfo: reqBody.paymentInfo || reqBody,
      createdBy: actor.userId,
      transaction,
    });
  });

  return { status: 201, message: "Order payment recorded (V3)", data: payment };
};

export const getRequestDashboard = async (reqBody = {}, actor) => {
  const reqBy = reqBody.request_by || actor.userId;
  const statusId = Number(reqBody.status_id || 0) === 0 ? 1 : Number(reqBody.status_id);
  const filters = [];
  const replacements = { reqBy, statusId };

  if (!actor.isSuperAdmin) {
    filters.push("ur.company_id = :companyId");
    replacements.companyId = actor.companyId;
  }
  if (!actor.isAdmin) {
    filters.push("(ur.parent_id = :reqBy OR ur.created_by = :reqBy)");
  }
  const ownerWhere = filters.length ? filters.join(" AND ") : "1=1";

  const [counts] = await sequelize.query(
    `SELECT SUM(CASE WHEN ur.request_status = 1 THEN 1 ELSE 0 END) AS Pending,
            SUM(CASE WHEN ur.request_status = 2 THEN 1 ELSE 0 END) AS Processing,
            SUM(CASE WHEN ur.request_status = 3 THEN 1 ELSE 0 END) AS Dispatched,
            SUM(CASE WHEN ur.request_status = 4 THEN 1 ELSE 0 END) AS Rejected
     FROM user_request ur WHERE ${ownerWhere}`,
    { replacements, type: QueryTypes.SELECT }
  );

  const list = await sequelize.query(
    `SELECT ur.*,
            dc.device_category_name, dsc.device_subcategory_name,
            rs.request_status_name, sm.StateName,
            ap.plan_name AS authority_plan_name,
            ep.first_name AS parent_name, upp.org_name AS parent_org,
            ec.first_name AS created_by_name, upc.org_name AS created_by_org,
            pm.payment_mode, ps.patment_status AS payment_status_name,
            sa.Address AS shipping_address, cp.VoucherNo, cp.varify_status_id,
            (SELECT COUNT(*) FROM order_line_master v
             WHERE v.fk_request_id = ur.pk_request_id AND v.fk_order_header_id = 2) AS Receive_qty
     FROM user_request ur
     INNER JOIN store_device_category dc ON ur.fk_category_id = dc.pk_device_category_id
     INNER JOIN store_device_subcategory dsc ON ur.fk_subcategory_id = dsc.pk_device_subcategory_id
     INNER JOIN request_status rs ON ur.request_status = rs.request_status_id
     LEFT JOIN authority_plan_Master ap ON ur.fk_plan_id = ap.pk_plan_id
     LEFT JOIN State_Master sm ON ur.fk_state_id = sm.StateId
     LEFT JOIN user_master ep ON ur.parent_id = ep.id
     LEFT JOIN user_profile upp ON ep.id = upp.user_id
     LEFT JOIN user_master ec ON ur.created_by = ec.id
     LEFT JOIN user_profile upc ON ec.id = upc.user_id
     LEFT JOIN master_payment_mode pm ON ur.fk_payment_mode_id = pm.payment_mode_id
     LEFT JOIN master_payment_status ps ON ur.fk_payment_status_id = ps.payment_status_id
     LEFT JOIN Shipping_Address sa ON ur.fk_shiping_id = sa.ShipingId
     LEFT JOIN customer_payment cp ON ur.pk_request_id = cp.customer_request_id AND cp.isService = 0
     WHERE ${ownerWhere} AND ur.request_status = :statusId
     ORDER BY ur.pk_request_id DESC`,
    { replacements, type: QueryTypes.SELECT }
  );

  return {
    Pending: Number(counts?.Pending || 0),
    Processing: Number(counts?.Processing || 0),
    Dispatched: Number(counts?.Dispatched || 0),
    Rejected: Number(counts?.Rejected || 0),
    RequestList: list.map((r) => ({ ...r, balance_qty: Number(r.request_qty || 0) - Number(r.Receive_qty || 0) })),
  };
};

export const getRequestById = async ({ pk_request_id }, actor) => {
  const companyFilter = actor.isSuperAdmin ? "" : "AND ur.company_id = :companyId";
  return sequelize.query(
    `SELECT ur.*, dc.device_category_name, dsc.device_subcategory_name, dsc.fk_gst_id,
            g.GST_NAME, g.HSN_CODE, g.CGST, g.SGST, g.IGST,
            up.org_name AS party_name, ec.first_name AS created_by_name,
            sa.Address AS shipping_address, sm.StateName
     FROM user_request ur
     INNER JOIN store_device_category dc ON ur.fk_category_id = dc.pk_device_category_id
     INNER JOIN store_device_subcategory dsc ON ur.fk_subcategory_id = dsc.pk_device_subcategory_id
     LEFT JOIN Master_GST g ON dsc.fk_gst_id = g.Pk_gst_id
     LEFT JOIN user_master ec ON ur.created_by = ec.id
     LEFT JOIN user_profile up ON ec.id = up.user_id
     LEFT JOIN Shipping_Address sa ON ur.fk_shiping_id = sa.ShipingId
     LEFT JOIN State_Master sm ON ur.fk_state_id = sm.StateId
     WHERE ur.pk_request_id = :reqId ${companyFilter}`,
    { replacements: { reqId: Number(pk_request_id), companyId: actor.companyId }, type: QueryTypes.SELECT }
  );
};

export const getInterIntraStatusById = async ({ created_by, ShipingId, fk_gst_id }, actor) => {
  const targetUserId = created_by || actor.userId;
  const [profile, shipping, gst] = await Promise.all([
    user_profile.findOne({ where: { user_id: targetUserId }, raw: true }),
    Shipping_Address.findByPk(Number(ShipingId), { raw: true }),
    fk_gst_id ? Master_GST.findByPk(Number(fk_gst_id), { raw: true }) : Master_GST.findOne({ raw: true }),
  ]);
  if (!shipping || !gst) return { status: 404, message: "Shipping address or GST not found" };

  const sameState = profile && Number(profile.pk_state_id) === Number(shipping.pk_state_id);
  return {
    status: 200,
    message: "GST inter/intra status resolved",
    data: {
      ...gst,
      GST_NAME: sameState ? "Intra-State" : "Inter-State",
      CGST: sameState ? gst.CGST : 0,
      SGST: sameState ? gst.SGST : 0,
      IGST: sameState ? 0 : gst.IGST,
    },
  };
};

export const getTaxCalculation = async ({ created_by, ShippingId, fk_subcategory_id }, actor) => {
  const targetUserId = created_by || actor.userId;
  const user = await userModel.findByPk(targetUserId, { raw: true });
  if (!user) return { status: 404, message: "User not found" };

  const [shipping, parentProfile, subCat] = await Promise.all([
    Shipping_Address.findOne({ where: { user_id: user.id, ShipingId: Number(ShippingId) }, raw: true }),
    user.parentId ? user_profile.findOne({ where: { user_id: user.parentId }, raw: true }) : Promise.resolve(null),
    store_device_subcategory.findByPk(Number(fk_subcategory_id), { raw: true }),
  ]);
  if (!shipping || !subCat) return { status: 404, message: "Shipping address or subcategory not found" };
  const gst = await Master_GST.findByPk(subCat.fk_gst_id, { raw: true });
  if (!gst) return { status: 404, message: "GST slab not found" };

  const sameState = parentProfile && Number(shipping.pk_state_id) === Number(parentProfile.pk_state_id);
  return {
    status: 200,
    message: "Tax calculated",
    data: {
      hsn_code: gst.HSN_CODE,
      cgst: sameState ? gst.CGST : 0,
      sgst: sameState ? gst.SGST : 0,
      igst: sameState ? 0 : gst.IGST,
    },
  };
};

export const updateRazorPaymentAsync = async ({ payment_id }) => {
  if (!payment_id) return { status: 400, message: "payment_id is required" };
  const keyId = process.env.RAZORPAY_KEY_ID || "";
  const keySecret = process.env.RAZORPAY_KEY_SECRET || "";
  const auth = Buffer.from(`${keyId}:${keySecret}`).toString("base64");
  const res = await fetch(`https://api.razorpay.com/v1/payments/${encodeURIComponent(payment_id)}`, {
    headers: { Authorization: `Basic ${auth}` },
    signal: AbortSignal.timeout(15000),
  });
  const data = await res.json();
  if (!res.ok) return { status: res.status, message: data?.error?.description || "Razorpay fetch failed", data };
  return { status: 200, message: "Razorpay payment fetched", data };
};

export const getOrderRequestDetails = async ({ pk_request_id, created_by }, actor) => {
  const replacements = { reqId: Number(pk_request_id), companyId: actor.companyId };
  const filters = ["l.fk_request_id = :reqId", "l.fk_order_header_id = 2"];
  if (!actor.isSuperAdmin) filters.push("l.company_id = :companyId");
  if (created_by) {
    filters.push("l.to_user_id = :createdBy");
    replacements.createdBy = created_by;
  }
  const whereSql = filters.join(" AND ");

  const headers = await sequelize.query(
    `SELECT l.fk_order_header_id, l.to_user_id, CAST(l.creation_time AS DATE) AS issue_date,
            l.fk_request_id, l.Issued_by, l.fk_device_type_id,
            dsc.device_subcategory_name, up.org_name AS party_name, ei.first_name AS issued_by_name,
            COUNT(*) AS qty
     FROM order_line_master l
     LEFT JOIN store_device_subcategory dsc ON l.fk_device_type_id = dsc.pk_device_subcategory_id
     LEFT JOIN user_profile up ON l.to_user_id = up.user_id
     LEFT JOIN user_master ei ON l.Issued_by = ei.id
     WHERE ${whereSql}
     GROUP BY l.fk_order_header_id, l.to_user_id, CAST(l.creation_time AS DATE),
              l.fk_request_id, l.Issued_by, l.fk_device_type_id,
              dsc.device_subcategory_name, up.org_name, ei.first_name`,
    { replacements, type: QueryTypes.SELECT }
  );

  const devices = await sequelize.query(
    `SELECT l.*, d.uid, d.imei, d.iccid, u.device_sno, u.activation_string, s.first_sim, s.card_status
     FROM order_line_master l
     INNER JOIN portal_device_master d ON l.fk_device_id = d.device_id
     LEFT JOIN device_upload_master u ON d.device_id = u.fk_device_id
     LEFT JOIN sim_master s ON d.iccid = s.iccid
     WHERE ${whereSql}`,
    { replacements, type: QueryTypes.SELECT }
  );

  return { headers, devices };
};

export const updateRequestOrderStatus = async ({ pk_request_id, new_status_id, Remarks }, actor) => {
  const order = await user_request.findOne({
    where: { pk_request_id: Number(pk_request_id), ...(actor.isSuperAdmin ? {} : { company_id: actor.companyId }) },
  });
  if (!order) return { status: 404, message: "Order request not found" };

  await sequelize.transaction(async (transaction) => {
    await user_request_transaction.create(
      {
        fk_request_id: order.pk_request_id,
        old_status_id: order.request_status,
        new_status_id: Number(new_status_id),
        log_date: new Date(),
        log_by: actor.userId,
        transaction_type_id: 1,
        Remarks: Remarks || "",
      },
      { transaction }
    );
    await order.update({ request_status: Number(new_status_id) }, { transaction });
  });
  return { status: 200, message: "Order status updated", data: order };
};

export const getOrderPaymentDetails = async ({ pk_request_id, created_by, isService = 0 }, actor) => {
  const filters = ["cp.customer_request_id = :reqId", "cp.isService = :isService"];
  const replacements = { reqId: Number(pk_request_id), isService: Number(isService || 0), uploadBase: UPLOAD_BASE_URL, companyId: actor.companyId };
  if (!actor.isSuperAdmin) filters.push("cp.company_id = :companyId");
  if (created_by) {
    filters.push("cp.customer_id = :custId");
    replacements.custId = created_by;
  }

  return sequelize.query(
    `SELECT cp.*, pm.payment_mode AS mode_name,
            ISNULL(ps.patment_status, 'pending') AS varify_status_name,
            CASE WHEN cp.image_file IS NULL OR cp.image_file = '' THEN '#'
                 ELSE CONCAT(:uploadBase, '/Receipt/', cp.image_file) END AS image_url
     FROM customer_payment cp
     LEFT JOIN master_payment_mode pm ON cp.payment_mode_id = pm.payment_mode_id
     LEFT JOIN master_payment_status ps ON cp.varify_status_id = ps.payment_status_id
     WHERE ${filters.join(" AND ")}`,
    { replacements, type: QueryTypes.SELECT }
  );
};

export const updateRequestPaymentStatus = async ({ pk_request_id, new_status_id, Remarks }, actor) => {
  const order = await user_request.findOne({
    where: { pk_request_id: Number(pk_request_id), ...(actor.isSuperAdmin ? {} : { company_id: actor.companyId }) },
  });
  if (!order) return { status: 404, message: "Order request not found" };

  const now = new Date();
  await sequelize.transaction(async (transaction) => {
    await user_request_transaction.create(
      {
        fk_request_id: order.pk_request_id,
        old_status_id: order.fk_payment_status_id,
        new_status_id: Number(new_status_id),
        log_date: now,
        log_by: actor.userId,
        transaction_type_id: 2,
        Remarks: Remarks || "",
      },
      { transaction }
    );
    await order.update({ fk_payment_status_id: Number(new_status_id) }, { transaction });
    await customer_payment.update(
      { varify_status_id: Number(new_status_id), varify_by: actor.userId, verify_date: now, remarks: Remarks || "" },
      { where: { customer_request_id: order.pk_request_id, isService: 0 }, transaction }
    );
  });
  return { status: 200, message: "Order payment status updated", data: order };
};
