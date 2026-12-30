import { communicationDeviceName, withCommunicationDevices } from "../communicationService/communicationService.js";
import { Op, QueryTypes } from "sequelize";
import { sequelize } from "../../config/db.config.js";
import {
  userModel,
  portal_device_master,
  order_header_master,
  order_line_master,
  store_device_subcategory,
} from "../../models/index.js";
import { parseExcelRows } from "../../utils/portalHelpers.js";

const generatePoNo = async () => {
  const now = new Date();
  const prefix = `PO${now.getFullYear()}${String(now.getMonth() + 1).padStart(2, "0")}${String(now.getDate()).padStart(2, "0")}`;
  const last = await order_header_master.findOne({
    where: { auto_invoice_no: { [Op.like]: `${prefix}%` } },
    order: [["pk_order_header_id", "DESC"]],
    raw: true,
  });
  let nextNum = 1;
  if (last?.auto_invoice_no && last.auto_invoice_no.length > 10) {
    const parsed = parseInt(last.auto_invoice_no.slice(10), 10);
    if (!Number.isNaN(parsed)) nextNum = parsed + 1;
  }
  return `${prefix}${String(nextNum).padStart(3, "0")}`;
};

export const checkDeviceBalance = async (targetUserId, actor) => {
  const userId = targetUserId || actor.userId;
  const count = await portal_device_master.count({
    where: {
      company_id: actor.companyId,
      user_id: userId,
      is_deleted: false,
      is_active: true,
    },
  });
  return { availableCount: count };
};

/** Direct sale without an order: a Manufacturer sends only its own stock, and only to its direct users, not to those of a reseller. */
const saleError = (from, to, actor) => {
  if (actor.isAdmin) return null;
  const same = (a, b) => String(a ?? "").toLowerCase() === String(b ?? "").toLowerCase();
  return same(from.id, actor.userId) && same(to.parentId, actor.userId)
    ? null : { status: 403, message: "You can sell only your own stock to your direct users" };
};

export const generateSales = async (dto, actor) => {
  if (!(Number(dto.quantity) > 0)) return { status: 400, message: "Check Order Quantity" };

  const fromUserId = dto.from_user_id || actor.userId;
  const toUserId = dto.to_user_id || dto.fk_client_id;
  if (!toUserId) return { status: 400, message: "to_user_id is required" };

  const [fromUser, toUser] = await Promise.all([
    userModel.findOne({ where: { id: fromUserId, is_deleted: false }, raw: true }),
    userModel.findOne({ where: { id: toUserId, is_deleted: false }, raw: true }),
  ]);
  if (!fromUser || !toUser) return { status: 404, message: "Source or target user not found" };
  if (!actor.isSuperAdmin && (fromUser.company_id !== actor.companyId || toUser.company_id !== actor.companyId)) {
    return { status: 403, message: "Users must belong to your company" };
  }
  const notAllowed = saleError(fromUser, toUser, actor);
  if (notAllowed) return notAllowed;

  return sequelize.transaction(async (transaction) => {
    const now = new Date();
    const header = await order_header_master.create(
      {
        company_id: actor.companyId,
        po_no: dto.po_no || "",
        order_date: dto.order_date ? new Date(dto.order_date) : now,
        fk_product_id: Number(dto.fk_product_id || 0),
        from_user_id: fromUser.id,
        to_user_id: toUser.id,
        rate: Number(dto.rate || 0),
        quantity: Number(dto.quantity),
        tax: Number(dto.tax || 0),
        invoice_no: dto.invoice_no || "",
        remarks: dto.remarks || "",
        fk_sales_manager_id: Number(dto.fk_sales_manager_id || 0),
        creation_time: now,
        last_update_on: now,
        fk_parent_id: fromUser.id,
        fk_client_id: toUser.id,
        auto_invoice_no: await generatePoNo(),
        isDeleted: 0,
      },
      { transaction }
    );

    const devices = await portal_device_master.findAll({
      where: { company_id: actor.companyId, user_id: fromUser.id, is_deleted: false, is_active: true },
      limit: Number(dto.quantity),
      transaction,
    });

    for (const dev of devices) {
      await order_line_master.create(
        {
          company_id: actor.companyId,
          fk_order_header_id: header.pk_order_header_id,
          order_for: 1,
          fk_device_id: dev.device_id,
          creation_time: now,
          last_update_on: now,
          fk_request_id: header.pk_order_header_id,
          Issued_by: actor.userId,
          fk_device_type_id: dev.fk_device_type_id,
          from_user_id: fromUser.id,
          to_user_id: toUser.id,
          issue_type: "SALE",
        },
        { transaction }
      );
      await dev.update(
        {
          assigned_by_user_id: fromUser.id,
          user_id: toUser.id,
          updated_by: actor.userId,
          updated_date: now,
        },
        { transaction }
      );
    }

    return { status: 201, message: "Sales order generated successfully", data: header };
  });
};

export const getGenerateSales = async (targetUserId, actor) => {
  const userId = targetUserId || actor.userId;
  const where = {
    isDeleted: 0,
    [Op.or]: [{ from_user_id: userId }, { to_user_id: userId }],
  };
  if (!actor.isSuperAdmin) where.company_id = actor.companyId;
  const rows = await order_header_master.findAll({ where, raw: true });
  return rows.map((e) => {
    const base = Number(e.rate || 0) * Number(e.quantity || 0);
    const taxAmt = Number(e.tax || 0) ? base / Number(e.tax) : 0;
    return { ...e, amount: Math.round((base + taxAmt) * 100) / 100 };
  });
};

export const createSalesOrder = async (dto, actor) => {
  if (!(Number(dto.quantity) > 0)) return { status: 400, message: "Quantity must be greater than 0" };
  const fromUserId = dto.fk_parent_id || dto.from_user_id || actor.userId;
  const toUserId = dto.fk_client_id || dto.to_user_id;
  const [parent, client, product] = await Promise.all([
    userModel.findOne({ where: { id: fromUserId, is_deleted: false }, raw: true }),
    userModel.findOne({ where: { id: toUserId, is_deleted: false }, raw: true }),
    store_device_subcategory.findByPk(Number(dto.fk_product_id)),
  ]);
  if (!parent || !client || !product) {
    return { status: 404, message: "Parent user, client user, or product subcategory not found" };
  }
  if (!actor.isSuperAdmin && (parent.company_id !== actor.companyId || client.company_id !== actor.companyId)) {
    return { status: 403, message: "Users must belong to your company" };
  }
  const notAllowed = saleError(parent, client, actor);
  if (notAllowed) return notAllowed;

  const autoPo = await generatePoNo();
  const now = new Date();
  const row = await order_header_master.create({
    company_id: actor.companyId,
    po_no: dto.po_no || "",
    order_date: dto.order_date ? new Date(dto.order_date) : now,
    fk_product_id: Number(dto.fk_product_id),
    from_user_id: parent.id,
    to_user_id: client.id,
    rate: Number(dto.rate || 0),
    quantity: Number(dto.quantity),
    tax: Number(dto.tax || 0),
    invoice_no: dto.invoice_no || "",
    remarks: dto.remarks || "",
    fk_sales_manager_id: Number(dto.fk_sales_manager_id || 0),
    creation_time: now,
    last_update_on: now,
    fk_parent_id: parent.id,
    fk_client_id: client.id,
    auto_invoice_no: autoPo,
    isDeleted: 0,
  });
  return { status: 201, message: "Sales PO created successfully", data: row };
};

export const salesOrderList = async ({ parentId, clientId = null } = {}, actor) => {
  const filters = ["e.isDeleted = 0"];
  const replacements = {};
  if (!actor.isSuperAdmin) {
    filters.push("e.company_id = :companyId");
    replacements.companyId = actor.companyId;
  }
  if (parentId || !actor.isAdmin) {
    filters.push("e.from_user_id = :parentId");
    replacements.parentId = parentId || actor.userId;
  }
  if (clientId) {
    filters.push("e.to_user_id = :clientId");
    replacements.clientId = clientId;
  }

  const rows = await sequelize.query(
    `SELECT e.*, CONCAT(p.first_name, ' ', ISNULL(p.last_name, '')) AS parent_name,
            CONCAT(c.first_name, ' ', ISNULL(c.last_name, '')) AS client_name,
            up.org_name AS client_org, d.device_subcategory_name,
            (SELECT COUNT(*) FROM order_line_master l
             WHERE l.fk_order_header_id = 1 AND l.fk_request_id = e.pk_order_header_id) AS assign_quantity
     FROM order_header_master e
     LEFT JOIN user_master p ON e.from_user_id = p.id
     LEFT JOIN user_master c ON e.to_user_id = c.id
     LEFT JOIN user_profile up ON c.id = up.user_id
     LEFT JOIN store_device_subcategory d ON e.fk_product_id = d.pk_device_subcategory_id
     WHERE ${filters.join(" AND ")}
     ORDER BY e.pk_order_header_id DESC`,
    { replacements, type: QueryTypes.SELECT }
  );
  return rows.map((r) => ({ ...r, is_Accessable: Number(r.assign_quantity) === 0 ? 1 : 0 }));
};

export const salesDeviceUploadValidate = async (fileBuffer, uploadId, actor) => {
  const order = await order_header_master.findOne({
    where: { pk_order_header_id: Number(uploadId), ...(actor.isSuperAdmin ? {} : { company_id: actor.companyId }) },
    raw: true,
  });
  if (!order) return { status: 404, message: "PO header not found" };

  const rows = parseExcelRows(fileBuffer);
  const dataRows = rows.slice(1).filter((r) => r.some((cell) => String(cell).trim() !== ""));
  let failCount = 0;
  const list = dataRows.map((r) => {
    const uid = String(r[0] ?? "").trim();
    const imei = String(r[1] ?? "").trim();
    const iccid = String(r[2] ?? "").trim();
    const valid = uid.length === 13 && imei.length === 15 && iccid.length === 19;
    if (!valid) failCount++;
    return {
      uid,
      imei,
      iccid,
      device_status_id: valid ? 1 : 0,
      device_status: valid ? "Pass" : "Fail",
    };
  });

  const quantityMatches = list.length === Number(order.quantity);
  return {
    status: 200,
    message: "Validation completed",
    data: {
      device_count: list.length,
      device_request: order.quantity,
      IsRequestSend: quantityMatches && failCount === 0 ? 1 : 0,
      list,
    },
  };
};

export const salesDeviceUpload = async (fileBuffer, uploadId, actor) => {
  const order = await order_header_master.findOne({
    where: { pk_order_header_id: Number(uploadId), ...(actor.isSuperAdmin ? {} : { company_id: actor.companyId }) },
    raw: true,
  });
  if (!order) return { status: 404, message: "PO header not found" };

  const rows = parseExcelRows(fileBuffer);
  const dataRows = rows.slice(1).filter((r) => r.some((cell) => String(cell).trim() !== ""));
  if (!dataRows.length) return { status: 400, message: "Excel file contains no data rows" };

  const now = new Date();
  let inserted = 0;
  const devices = dataRows
    .filter((r) => [0, 1, 2].every((i) => String(r[i] ?? "").trim()))
    .map((r) => ({ imei: String(r[1]).trim(), sim_no: String(r[2]).trim().slice(0, 20) }));
  const device_name = devices.length ? await communicationDeviceName({ productId: order.fk_product_id }) : null;
  await withCommunicationDevices(devices.map((d) => ({ ...d, device_name })), () => sequelize.transaction(async (transaction) => {
    for (const r of dataRows) {
      const uid = String(r[0] ?? "").trim();
      const imei = String(r[1] ?? "").trim();
      const iccid = String(r[2] ?? "").trim();
      if (!uid || !imei || !iccid) continue;

      const dev = await portal_device_master.create(
        {
          uid,
          imei,
          iccid,
          company_id: order.company_id,
          user_id: order.to_user_id || order.from_user_id,
          assigned_by_user_id: order.from_user_id,
          fk_device_type_id: order.fk_product_id,
          created_date: now,
          updated_date: now,
          is_active: true,
          is_deleted: false,
          created_by: actor.userId,
        },
        { transaction }
      );
      await order_line_master.create(
        {
          company_id: order.company_id,
          fk_order_header_id: 1,
          order_for: 1,
          fk_device_id: dev.device_id,
          creation_time: now,
          last_update_on: now,
          fk_request_id: Number(uploadId),
          Issued_by: actor.userId,
          fk_device_type_id: order.fk_product_id,
          from_user_id: order.from_user_id,
          to_user_id: order.to_user_id,
          issue_type: "UPLOAD",
        },
        { transaction }
      );
      inserted++;
    }
  }));

  return { status: 201, message: `${inserted} devices uploaded successfully`, data: { inserted } };
};

export const salesDeviceUploadList = async ({ po_request_id }, actor) =>
  sequelize.query(
    `SELECT d.*, u.device_sno, u.activation_string, s.card_state, s.card_status, s.first_sim, s.first_tsp, i.integrator_name
     FROM order_line_master l
     INNER JOIN portal_device_master d ON l.fk_device_id = d.device_id
     LEFT JOIN device_upload_master u ON d.device_id = u.fk_device_id
     LEFT JOIN sim_master s ON d.iccid = s.iccid
     LEFT JOIN sim_integrator_master i ON s.fk_integrator_code = i.integrator_code
     WHERE l.fk_order_header_id = 1 AND l.fk_request_id = :poReqId AND l.company_id = :companyId`,
    { replacements: { poReqId: Number(po_request_id), companyId: actor.companyId }, type: QueryTypes.SELECT }
  );

export const updateDocketNumber = async ({ po_request_id, docket_no }, actor) => {
  const existing = await order_header_master.findOne({
    where: { pk_order_header_id: Number(po_request_id), ...(actor.isSuperAdmin ? {} : { company_id: actor.companyId }) },
  });
  if (!existing) return { status: 404, message: "PO header not found" };
  await existing.update({ docket_no, last_update_on: new Date() });
  return { status: 200, message: "Docket number updated", data: existing };
};

export const updateSalesOrder = async (dto, actor) => {
  const existing = await order_header_master.findOne({
    where: { pk_order_header_id: Number(dto.pk_order_header_id), ...(actor.isSuperAdmin ? {} : { company_id: actor.companyId }) },
  });
  if (!existing) return { status: 404, message: "PO header not found" };
  await existing.update({
    invoice_no: dto.invoice_no ?? existing.invoice_no,
    order_date: dto.order_date ? new Date(dto.order_date) : existing.order_date,
    po_no: dto.po_no ?? existing.po_no,
    rate: dto.rate !== undefined ? Number(dto.rate) : existing.rate,
    tax: dto.tax !== undefined ? Number(dto.tax) : existing.tax,
    remarks: dto.remarks ?? existing.remarks,
    last_update_on: new Date(),
  });
  return { status: 200, message: "Sales PO updated", data: existing };
};

export const deleteSalesOrderById = async ({ po_request_id }, actor) => {
  const existing = await order_header_master.findOne({
    where: { pk_order_header_id: Number(po_request_id), ...(actor.isSuperAdmin ? {} : { company_id: actor.companyId }) },
  });
  if (!existing) return { status: 404, message: "PO header not found" };

  const issuedCount = await order_line_master.count({
    where: { fk_request_id: Number(po_request_id), fk_order_header_id: 1 },
  });
  if (issuedCount > 0) {
    return { status: 400, message: "Cannot delete details after issue or assign devices!" };
  }
  await existing.update({ isDeleted: 1, last_update_on: new Date() });
  return { status: 200, message: "Sales PO deleted" };
};
