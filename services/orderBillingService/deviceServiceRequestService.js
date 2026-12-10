import { QueryTypes } from "sequelize";
import { sequelize } from "../../config/db.config.js";
import {
  userModel,
  user_device_request,
  user_device_sub_request,
  user_service_transaction,
  customer_payment,
} from "../../models/index.js";
import { createPaymentEntry } from "./customerPaymentService.js";

export const generateDeviceServiceRequest = async ({ fk_service_id, fk_client_id, Remarks, device_Requests }, actor) => {
  if (!fk_service_id || !Array.isArray(device_Requests) || !device_Requests.length) {
    return { status: 400, message: "fk_service_id and device_Requests are required" };
  }
  const clientId = fk_client_id || actor.userId;
  const user = await userModel.findOne({ where: { id: clientId, is_deleted: false }, raw: true });
  if (!user) return { status: 404, message: "Client user not found" };

  const now = new Date();
  const res = await sequelize.transaction(async (transaction) => {
    const reqRow = await user_device_request.create(
      {
        company_id: user.company_id,
        fk_service_id: Number(fk_service_id),
        fk_client_id: clientId,
        fk_parent_id: user.parentId || null,
        created_date: now,
        created_by: actor.userId,
        last_updated_by: actor.userId,
        last_updated_date: now,
        net_request: device_Requests.length,
        fk_request_status_id: 1,
        fk_payment_status_id: 1,
        Remarks: Remarks || null,
        item_rate: 0,
        amount: 0,
        cgst: 0,
        sgst: 0,
        igst: 0,
        tax: 0,
        net_amount: 0,
        rounding: 0,
        bill_amount: 0,
        cgst_per: 0,
        sgst_per: 0,
        igst_per: 0,
        isIntraGST: 0,
      },
      { transaction }
    );

    await user_device_sub_request.bulkCreate(
      device_Requests.map((d) => ({
        fk_device_id: Number(d.fk_device_id || d),
        fk_service_id: Number(fk_service_id),
        creation_date: now,
        fk_device_request_id: reqRow.pk_device_request_id,
      })),
      { transaction }
    );
    return { RequestId: reqRow.pk_device_request_id, TotalDevices: device_Requests.length };
  });

  return { status: 201, message: "Device service request created", data: res };
};

export const getServiceDashboard = async ({ request_by, status_id = 0 }, actor) => {
  const clientId = request_by || actor.userId;
  const statusFilter = Number(status_id) === 0 ? 1 : Number(status_id);
  const filters = [];
  const replacements = { clientId, statusFilter };

  if (!actor.isSuperAdmin) {
    filters.push("udr.company_id = :companyId");
    replacements.companyId = actor.companyId;
  }
  if (!actor.isAdmin) {
    filters.push("(udr.fk_parent_id = :clientId OR udr.fk_client_id = :clientId OR udr.created_by = :clientId)");
  }
  const ownerWhere = filters.length ? filters.join(" AND ") : "1=1";

  const [counts] = await sequelize.query(
    `SELECT SUM(CASE WHEN fk_request_status_id = 1 THEN 1 ELSE 0 END) AS Pending,
            SUM(CASE WHEN fk_request_status_id = 2 THEN 1 ELSE 0 END) AS Processing,
            SUM(CASE WHEN fk_request_status_id = 3 THEN 1 ELSE 0 END) AS Dispatched,
            SUM(CASE WHEN fk_request_status_id = 4 THEN 1 ELSE 0 END) AS Rejected
     FROM user_device_request udr WHERE ${ownerWhere}`,
    { replacements, type: QueryTypes.SELECT }
  );

  const list = await sequelize.query(
    `SELECT udr.*, sm.service_name, rs.request_status_name,
            ps.patment_status AS payment_status_name,
            ec.first_name AS client_name, up.org_name AS client_org,
            cp.VoucherNo, cp.varify_status_id,
            CASE WHEN udr.bill_amount > 0 THEN 1 ELSE 0 END AS isInvoiceGenerated
     FROM user_device_request udr
     LEFT JOIN service_master sm ON udr.fk_service_id = sm.pk_service_id
     LEFT JOIN request_status rs ON udr.fk_request_status_id = rs.request_status_id
     LEFT JOIN master_payment_status ps ON udr.fk_payment_status_id = ps.payment_status_id
     LEFT JOIN user_master ec ON udr.fk_client_id = ec.id
     LEFT JOIN user_profile up ON ec.id = up.user_id
     LEFT JOIN customer_payment cp ON udr.pk_device_request_id = cp.customer_request_id AND cp.isService = 1
     WHERE ${ownerWhere} AND udr.fk_request_status_id = :statusFilter
     ORDER BY udr.pk_device_request_id DESC`,
    { replacements, type: QueryTypes.SELECT }
  );

  const reqIds = list.map((r) => r.pk_device_request_id);
  const items = reqIds.length
    ? await sequelize.query(
        `SELECT sr.*, d.uid, d.imei, d.iccid
         FROM user_device_sub_request sr
         INNER JOIN portal_device_master d ON sr.fk_device_id = d.device_id
         WHERE sr.fk_device_request_id IN (:reqIds)`,
        { replacements: { reqIds }, type: QueryTypes.SELECT }
      )
    : [];

  return {
    Pending: Number(counts?.Pending || 0),
    Processing: Number(counts?.Processing || 0),
    Dispatched: Number(counts?.Dispatched || 0),
    Rejected: Number(counts?.Rejected || 0),
    ServiceList: list.map((r) => ({
      ...r,
      itemList: items.filter((i) => String(i.fk_device_request_id) === String(r.pk_device_request_id)),
    })),
  };
};

export const generateServiceInvoice = async (dto, actor) => {
  const reqRow = await user_device_request.findOne({
    where: { pk_device_request_id: Number(dto.pk_device_request_id), ...(actor.isSuperAdmin ? {} : { company_id: actor.companyId }) },
  });
  if (!reqRow || !reqRow.fk_service_id) return { status: 404, message: "Service request not found" };

  const paid = await customer_payment.count({
    where: { customer_request_id: reqRow.pk_device_request_id, isService: 1 },
  });
  if (paid > 0) return { status: 400, message: "Payment already exists for this service request" };

  await reqRow.update({
    item_rate: Number(dto.item_rate || 0),
    amount: Number(dto.amount || 0),
    cgst: Number(dto.cgst || 0),
    sgst: Number(dto.sgst || 0),
    igst: Number(dto.igst || 0),
    tax: Number(dto.tax || 0),
    net_amount: Number(dto.net_amount || 0),
    rounding: Number(dto.rounding || 0),
    bill_amount: Number(dto.bill_amount || 0),
    cgst_per: Number(dto.cgst_per || 0),
    sgst_per: Number(dto.sgst_per || 0),
    igst_per: Number(dto.igst_per || 0),
    invoice_remarks: dto.invoice_remarks || null,
    isIntraGST: Number(dto.isIntraGST || 0),
    tally_refrence_no: dto.tally_refrence_no || null,
    last_updated_by: actor.userId,
    last_updated_date: new Date(),
  });
  return { status: 200, message: "Service invoice generated", data: reqRow };
};

export const generateServicePayment = async (dto, actor) => {
  const reqRow = await user_device_request.findOne({
    where: { pk_device_request_id: Number(dto.pk_device_request_id), ...(actor.isSuperAdmin ? {} : { company_id: actor.companyId }) },
  });
  if (!reqRow) return { status: 404, message: "Service request not found" };
  const user = await userModel.findByPk(reqRow.fk_client_id, { raw: true });

  const payment = await sequelize.transaction(async (transaction) =>
    createPaymentEntry({
      companyId: reqRow.company_id,
      customerId: reqRow.fk_client_id,
      customerName: user?.first_name || "",
      mobileNo: user?.contact || "",
      categoryId: reqRow.fk_service_id,
      paymentModeId: dto.fk_payment_mode_id || 1,
      amount: dto.payment_amount || reqRow.bill_amount,
      requestId: reqRow.pk_device_request_id,
      isService: 1,
      paymentInfo: dto.paymentInfo || dto,
      createdBy: actor.userId,
      transaction,
    })
  );
  return { status: 201, message: "Service payment recorded", data: payment };
};

export const verifyServicePaymentByAccount = async ({ pk_request_id, new_status_id, Remarks }, actor) => {
  const reqRow = await user_device_request.findOne({
    where: { pk_device_request_id: Number(pk_request_id), ...(actor.isSuperAdmin ? {} : { company_id: actor.companyId }) },
  });
  if (!reqRow) return { status: 404, message: "Service request not found" };
  const now = new Date();

  await sequelize.transaction(async (transaction) => {
    await user_service_transaction.create(
      {
        fk_service_id: reqRow.pk_device_request_id,
        old_status_id: reqRow.fk_payment_status_id,
        new_status_id: Number(new_status_id),
        log_date: now,
        log_by: actor.userId,
        service_type_id: 2,
        Remarks: Remarks || "",
      },
      { transaction }
    );
    await reqRow.update({ fk_payment_status_id: Number(new_status_id), last_updated_by: actor.userId, last_updated_date: now }, { transaction });
    await customer_payment.update(
      { varify_status_id: Number(new_status_id), varify_by: actor.userId, verify_date: now, remarks: Remarks || "" },
      { where: { customer_request_id: reqRow.pk_device_request_id, isService: 1 }, transaction }
    );
  });
  return { status: 200, message: "Service payment verified", data: reqRow };
};

export const updateServiceStatus = async ({ pk_request_id, new_status_id, Remarks }, actor) => {
  const reqRow = await user_device_request.findOne({
    where: { pk_device_request_id: Number(pk_request_id), ...(actor.isSuperAdmin ? {} : { company_id: actor.companyId }) },
  });
  if (!reqRow) return { status: 404, message: "Service request not found" };
  const now = new Date();

  await sequelize.transaction(async (transaction) => {
    await user_service_transaction.create(
      {
        fk_service_id: reqRow.pk_device_request_id,
        old_status_id: reqRow.fk_request_status_id,
        new_status_id: Number(new_status_id),
        log_date: now,
        log_by: actor.userId,
        service_type_id: 1,
        Remarks: Remarks || "",
      },
      { transaction }
    );
    await reqRow.update({ fk_request_status_id: Number(new_status_id), last_updated_by: actor.userId, last_updated_date: now }, { transaction });
  });
  return { status: 200, message: "Service request status updated", data: reqRow };
};
