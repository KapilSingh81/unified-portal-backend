import { Op, QueryTypes } from "sequelize";
import { sequelize } from "../../config/db.config.js";
import {
  portal_device_master,
  portal_device_master_log,
  portal_device_master_delete_log,
  device_upload_master,
  cust_device_master,
  sim_master,
  order_line_master,
  master_plan_category,
} from "../../models/index.js";
import { resolveAccessibleUserIds } from "../../middleware/portalAuth.js";
import { linkDeviceWithCustomer, deLinkDeviceWithCustomer, parseExcelRows } from "../../utils/portalHelpers.js";
import { updateSimDetailsByIccid } from "../../utils/taisysClient.js";

export const isAlphaNum = (s) => /^[a-zA-Z0-9]+$/.test(s);
export const isDigits = (s) => /^[0-9]+$/.test(s);

export async function validateDeviceUploadOptions(options) {
  const [match] = await sequelize.query(
    `SELECT 1 AS valid
       FROM master_device_make_model model
       JOIN master_device_make make ON make.pk_device_make_id = model.fk_device_make_id
       CROSS JOIN store_device_subcategory product
       CROSS JOIN sim_integrator_master sim
       CROSS JOIN Backend_Master backend
      WHERE model.pk_device_model_id = :fk_device_model_id AND model.is_deleted = 0
        AND make.pk_device_make_id = :fk_device_make_id AND make.is_deleted = 0
        AND product.pk_device_subcategory_id = :fk_device_type_id
        AND sim.integrator_code = :fk_sim_type_id AND backend.BackendId = :fk_backend_id`,
    { replacements: options, type: QueryTypes.SELECT }
  );
  return !!match;
}

export async function addStockDevice(input, options, actor) {
  const { uid, imei, iccid } = input;
  if (![uid, imei, iccid].every((value) => typeof value === "string")) {
    return { status: 400, message: "UID, IMEI and ICCID are required" };
  }
  if (!/^(?:[a-z0-9]{13}|[a-z0-9]{15})$/i.test(uid.trim()) ||
      !/^\d{15}$/.test(imei.trim()) || !/^[a-z0-9]{19,20}$/i.test(iccid.trim())) {
    return { status: 400, message: "Check UID, IMEI and ICCID format" };
  }
  return addDevice({ uid, imei, iccid, ...options }, actor, { newStock: true });
}
/** Computes human-readable SIM validity duration string. */
export const computeSimDuration = (activatedDate, validTillDate) => {
  if (!activatedDate || !validTillDate) return "";
  const start = new Date(activatedDate);
  const end = new Date(validTillDate);
  if (Number.isNaN(start.getTime()) || Number.isNaN(end.getTime())) return "";
  const totalMonths = Math.max(0, (end.getFullYear() - start.getFullYear()) * 12 + (end.getMonth() - start.getMonth()));
  return `${Math.floor(totalMonths / 12)} Year & ${totalMonths % 12} Month`;
};

/** Resolves eligible plan category for a SIM card state/expiry. */
export const getPlanActionForSim = async (sim) => {
  if (!sim) return null;
  const cardStatus = String(sim.card_status || "").toUpperCase();
  let actionName = null;
  if (cardStatus === "INACTIVE") actionName = "OP";
  else if (cardStatus === "SUSPENDED") actionName = "RN";
  else if (cardStatus === "TERMINATED") actionName = "RAC";
  else if (cardStatus === "ACTIVE" && sim.valid_till_date) {
    const today = new Date();
    today.setUTCHours(0, 0, 0, 0);
    const vt = new Date(sim.valid_till_date);
    vt.setUTCHours(0, 0, 0, 0);
    const diff = Math.round((vt.getTime() - today.getTime()) / 86400000);
    if (diff > 30) actionName = "OPTP";
    else if (diff >= -30 && diff <= 30) actionName = "RN";
    else if (diff >= -60 && diff < -30) actionName = "RAC";
  }
  if (!actionName) return null;
  return master_plan_category.findOne({
    where: { action_name: actionName, is_active: true, is_deleted: false },
    raw: true,
  });
};

export const addDevice = async (dto, actor, { newStock = false } = {}) => {
  const uid = String(dto.uid || "").trim();
  const imei = String(dto.imei || "").trim();
  const iccid = String(dto.iccid || "").trim();

  if (![13, 15].includes(uid.length)) return { status: 400, message: "UID must be 13 or 15 characters" };
  if (imei.length !== 15) return { status: 400, message: "IMEI must be 15 characters" };
  if (![19, 20].includes(iccid.length)) return { status: 400, message: "ICCID must be 19 or 20 characters" };

  const [dupUid, dupImei, dupIccid] = await Promise.all([
    portal_device_master.count({ where: { uid } }),
    portal_device_master.count({ where: { imei } }),
    portal_device_master.count({ where: { iccid } }),
  ]);
  const errs = [];
  if (dupUid) errs.push("Duplicate UID");
  if (dupImei) errs.push("Duplicate IMEI");
  if (dupIccid) errs.push("Duplicate ICCID");
  if (errs.length) return { status: 409, message: errs.join(", ") };

  const targetCompanyId = dto.company_id && actor.isSuperAdmin ? dto.company_id : actor.companyId;
  const ownerUserId = dto.user_id || actor.userId;
  const now = new Date();

  const device = await sequelize.transaction(async (transaction) => {
    const dev = await portal_device_master.create(
      {
        uid,
        imei,
        iccid,
        company_id: targetCompanyId,
        user_id: ownerUserId,
        assigned_by_user_id: newStock ? null : actor.userId,
        fk_device_type_id: dto.fk_device_type_id ?? null,
        fk_device_make_id: dto.fk_device_make_id ?? null,
        fk_device_model_id: dto.fk_device_model_id ?? null,
        fk_sim_type_id: dto.fk_sim_type_id ?? null,
        fk_backend_id: dto.fk_backend_id ?? null,
        ref_no: dto.ref_no ?? null,
        created_date: now,
        updated_date: now,
        created_by: actor.userId,
        is_active: true,
        is_deleted: false,
      },
      { transaction }
    );

    await sim_master.create(
      {
        fk_product_id: dev.device_id,
        iccid,
        fk_integrator_code: dto.fk_sim_type_id ?? null,
        fk_backend_id: dto.fk_backend_id ?? null,
        card_state: "INACTIVE",
        filter_key: "INACTIVE",
        created_date: now,
        last_updated_date: now,
        is_updated: false,
      },
      { transaction }
    );

    await cust_device_master.create(
      {
        company_id: targetCompanyId,
        fk_device_id: dev.device_id,
        fk_assigned_by_user_id: actor.userId,
        fk_assigned_to_user_id: ownerUserId,
        assigned_datetime: now,
        created_by: actor.userId,
        created_date: now,
        deleted_date: now,
        is_active: true,
      },
      { transaction }
    );

    return dev;
  });

  try {
    await updateSimDetailsByIccid(iccid);
  } catch {
    // non-fatal external sync
  }

  return { status: 201, message: "Device added successfully", data: device };
};

export const updateDevice = async (dto, actor) => {
  if (!dto.device_id) return { status: 400, message: "device_id is required" };
  const uid = String(dto.uid || "").trim();
  const imei = String(dto.imei || "").trim();
  const iccid = String(dto.iccid || "").trim();

  if (![13, 15].includes(uid.length) || !isAlphaNum(uid)) return { status: 400, message: "Invalid UID" };
  if (imei.length !== 15 || !isAlphaNum(imei)) return { status: 400, message: "Invalid IMEI" };
  if (![19, 20].includes(iccid.length) || !isAlphaNum(iccid)) return { status: 400, message: "Invalid ICCID" };

  const dup = await portal_device_master.findOne({
    where: {
      device_id: { [Op.ne]: Number(dto.device_id) },
      [Op.or]: [{ uid }, { imei }, { iccid }],
    },
  });
  if (dup) return { status: 409, message: "Duplicate Data" };

  const where = { device_id: Number(dto.device_id), is_deleted: false };
  if (!actor.isSuperAdmin) where.company_id = actor.companyId;
  const device = await portal_device_master.findOne({ where });
  if (!device) return { status: 404, message: "Device not found" };

  const now = new Date();
  await device.update({
    uid,
    imei,
    iccid,
    fk_device_make_id: dto.fk_device_make_id ?? device.fk_device_make_id,
    fk_device_model_id: dto.fk_device_model_id ?? device.fk_device_model_id,
    fk_sim_type_id: dto.fk_sim_type_id ?? device.fk_sim_type_id,
    fk_backend_id: dto.fk_backend_id ?? device.fk_backend_id,
    updated_by: actor.userId,
    updated_date: now,
  });

  const sim = await sim_master.findOne({ where: { fk_product_id: device.device_id } });
  if (sim) {
    await sim.update({
      iccid,
      fk_integrator_code: dto.fk_sim_type_id ?? sim.fk_integrator_code,
      fk_backend_id: dto.fk_backend_id ?? sim.fk_backend_id,
      last_updated_date: now,
    });
  }

  try {
    await updateSimDetailsByIccid(iccid);
  } catch {
    // non-fatal
  }

  return { status: 200, message: "Device updated successfully", data: device };
};

export const verifyUploadDeviceData = async (fileBuffer, params, actor) => {
  const { fk_device_type_id, fk_make_id, fk_model_id, fk_sim_type_id, backend_id } = params;
  if (!fk_device_type_id || !fk_make_id || !fk_model_id || !fk_sim_type_id || !backend_id) {
    return { status: 400, message: "Device type, make, model, sim type and backend are required" };
  }

  const rows = parseExcelRows(fileBuffer);
  const dataRows = rows.slice(1).filter((r) => r.some((c) => String(c).trim() !== ""));
  if (!dataRows.length) return { status: 400, message: "No device rows found in file" };

  const items = dataRows.map((r) => ({
    uid: String(r[0] ?? "").trim(),
    imei: String(r[1] ?? "").trim(),
    iccid: String(r[2] ?? "").trim(),
    ref_no: String(r[3] ?? "").trim(),
    company_id: params.company_id && actor.isSuperAdmin ? params.company_id : actor.companyId,
    user_id: params.user_id || actor.userId,
    fk_device_type_id: Number(fk_device_type_id),
    fk_device_make_id: Number(fk_make_id),
    fk_device_model_id: Number(fk_model_id),
    fk_sim_type_id: Number(fk_sim_type_id),
    fk_backend_id: Number(backend_id),
    remarks: "Valid",
  }));

  const uids = [...new Set(items.map((x) => x.uid).filter(Boolean))];
  const imeis = [...new Set(items.map((x) => x.imei).filter(Boolean))];
  const iccids = [...new Set(items.map((x) => x.iccid).filter(Boolean))];

  const [existingUids, existingImeis, existingIccids] = await Promise.all([
    uids.length ? portal_device_master.findAll({ where: { uid: { [Op.in]: uids } }, attributes: ["uid"], raw: true }) : [],
    imeis.length ? portal_device_master.findAll({ where: { imei: { [Op.in]: imeis } }, attributes: ["imei"], raw: true }) : [],
    iccids.length ? portal_device_master.findAll({ where: { iccid: { [Op.in]: iccids } }, attributes: ["iccid"], raw: true }) : [],
  ]);

  const uidSet = new Set(existingUids.map((x) => x.uid));
  const imeiSet = new Set(existingImeis.map((x) => x.imei));
  const iccidSet = new Set(existingIccids.map((x) => x.iccid));

  const seen = { uid: new Set(), imei: new Set(), iccid: new Set() };
  for (const item of items) {
    const errs = [];
    if (![13, 15].includes(item.uid.length) || !isAlphaNum(item.uid)) errs.push("Invalid UID");
    if (item.imei.length !== 15 || !isDigits(item.imei)) errs.push("Invalid IMEI");
    if (![19, 20].includes(item.iccid.length) || !isAlphaNum(item.iccid)) errs.push("Invalid ICCID");
    if (uidSet.has(item.uid)) errs.push("Duplicate UID");
    if (imeiSet.has(item.imei)) errs.push("Duplicate IMEI");
    if (iccidSet.has(item.iccid)) errs.push("Duplicate ICCID");
    for (const [key, values] of Object.entries(seen)) {
      const identifier = item[key].toUpperCase();
      if (identifier && values.has(identifier)) errs.push("Duplicate " + key.toUpperCase() + " in file");
    }
    if (errs.length) item.remarks = errs.join(", ");
    else for (const [key, values] of Object.entries(seen)) values.add(item[key].toUpperCase());
  }

  return {
    status: 200,
    message: items.some((x) => x.remarks !== "Valid") ? "Validation completed with errors" : "All rows valid",
    data: items,
  };
};

export const uploadDeviceData = async (fileBuffer, params, actor) => {
  const verified = await verifyUploadDeviceData(fileBuffer, params, actor);
  if (verified.status !== 200) return verified;

  const validRows = verified.data.filter((x) => x.remarks === "Valid");
  if (!validRows.length) {
    return { status: 400, message: "No valid unique devices to upload", data: verified.data };
  }

  const now = new Date();
  const createdDevices = await sequelize.transaction(async (transaction) => {
    const list = [];
    for (const item of validRows) {
      const dev = await portal_device_master.create(
        {
          uid: item.uid,
          imei: item.imei,
          iccid: item.iccid,
          ref_no: item.ref_no,
          company_id: item.company_id,
          user_id: item.user_id,
          assigned_by_user_id: null,
          fk_device_type_id: item.fk_device_type_id,
          fk_device_make_id: item.fk_device_make_id,
          fk_device_model_id: item.fk_device_model_id,
          fk_sim_type_id: item.fk_sim_type_id,
          fk_backend_id: item.fk_backend_id,
          created_date: now,
          updated_date: now,
          created_by: actor.userId,
          is_active: true,
          is_deleted: false,
        },
        { transaction }
      );
      await sim_master.create(
        {
          fk_product_id: dev.device_id,
          iccid: item.iccid,
          fk_integrator_code: item.fk_sim_type_id,
          fk_backend_id: item.fk_backend_id,
          card_state: "INACTIVE",
          filter_key: "INACTIVE",
          created_date: now,
          last_updated_date: now,
          is_updated: false,
        },
        { transaction }
      );
      await cust_device_master.create(
        {
          company_id: item.company_id,
          fk_device_id: dev.device_id,
          fk_assigned_by_user_id: actor.userId,
          fk_assigned_to_user_id: item.user_id,
          assigned_datetime: now,
          created_by: actor.userId,
          created_date: now,
          deleted_date: now,
          is_active: true,
        },
        { transaction }
      );
      list.push(dev);
    }
    return list;
  });

  return {
    status: 201,
    message: `Inserted ${createdDevices.length} records`,
    data: { insertedCount: createdDevices.length },
  };
};

export const getDeviceList = async (dto = {}, actor, { exportAll = false } = {}) => {
  const allowedIds = await resolveAccessibleUserIds(actor, dto.user_id || null, dto.company_id || null);
  if (!allowedIds) return { Data: [], TotalCount: 0, PageNumber: 1, PageSize: 25 };

  const page = Math.max(1, Number(dto.PageNumber) || 1);
  const limit = Math.max(1, Math.min(200, Number(dto.PageSize) || 25));
  const offset = (page - 1) * limit;
  const filters = ["d.is_deleted = 0"];
  const replacements = { offset, limit };

  if (!actor.isSuperAdmin) {
    filters.push("d.company_id = :companyId");
    replacements.companyId = actor.companyId;
  } else if (dto.company_id) {
    filters.push("d.company_id = :companyId");
    replacements.companyId = dto.company_id;
  }
  if (!actor.isAdmin || dto.user_id) {
    if (!allowedIds.length) return { Data: [], TotalCount: 0, PageNumber: page, PageSize: limit };
    filters.push("d.user_id IN (:userIds)");
    replacements.userIds = allowedIds;
  }
  if (dto.devicetypeId && Number(dto.devicetypeId) > 0) {
    filters.push("d.fk_device_type_id = :devTypeId");
    replacements.devTypeId = Number(dto.devicetypeId);
  }
  const search = String(dto.SearchTerm || "").trim();
  if (search) {
    filters.push("(d.uid LIKE :q OR d.imei LIKE :q OR d.iccid LIKE :q)");
    replacements.q = `${search}%`;
  }
  const whereSql = filters.join(" AND ");

  const [countRow] = await sequelize.query(
    `SELECT COUNT(*) AS TotalCount FROM portal_device_master d WHERE ${whereSql}`,
    { replacements, type: QueryTypes.SELECT }
  );

  const rows = await sequelize.query(
    `SELECT d.*, CASE WHEN d.is_active = 0 THEN 'Inactive' WHEN d.assigned_by_user_id IS NULL THEN 'Available' ELSE 'Assigned' END AS device_stage,
            s.first_sim, s.first_tsp, s.first_status, s.second_sim, s.second_tsp, s.second_status,
            s.card_state, s.card_status, s.activated_date, s.valid_till_date, s.fk_integrator_code,
            si.integrator_name, upload.device_sno,
            c.name AS CompanyName,
            CONCAT(u.first_name, ' ', ISNULL(u.last_name, '')) AS OwnerName, up.org_name AS OwnerOrg,
            CONCAT(ab.first_name, ' ', ISNULL(ab.last_name, '')) AS AssignedByName,
            dsc.device_subcategory_name, mk.device_make_name, md.device_model_name, b.BackendName,
            CONCAT(FORMAT(ISNULL(d.created_date, GETDATE()), 'yyMMdd'), '-', d.device_id) AS ARCode
     FROM portal_device_master d
     LEFT JOIN sim_master s ON d.device_id = s.fk_product_id
     LEFT JOIN company_master c ON d.company_id = c.id
     LEFT JOIN user_master u ON d.user_id = u.id
     LEFT JOIN user_profile up ON u.id = up.user_id
     LEFT JOIN user_master ab ON d.assigned_by_user_id = ab.id
     LEFT JOIN store_device_subcategory dsc ON d.fk_device_type_id = dsc.pk_device_subcategory_id
     LEFT JOIN sim_integrator_master si ON s.fk_integrator_code = si.integrator_code
     LEFT JOIN master_device_make mk ON d.fk_device_make_id = mk.pk_device_make_id
     LEFT JOIN master_device_make_model md ON d.fk_device_model_id = md.pk_device_model_id
     LEFT JOIN Backend_Master b ON d.fk_backend_id = b.BackendId
     OUTER APPLY (
       SELECT TOP (1) du.device_sno
       FROM device_upload_master du
       WHERE du.fk_device_id = d.device_id
       ORDER BY du.pk_upload_id DESC
     ) upload
     WHERE ${whereSql}
     ORDER BY d.device_id DESC
     ${exportAll ? "" : "OFFSET :offset ROWS FETCH NEXT :limit ROWS ONLY"}`,
    { replacements, type: QueryTypes.SELECT }
  );

  return { Data: rows, TotalCount: countRow?.TotalCount || 0, PageNumber: page, PageSize: limit };
};

export const getDeviceSimStatusList = async (dto = {}, actor) => {
  const allowedIds = await resolveAccessibleUserIds(actor, dto.user_id || null, dto.company_id || null);
  if (!allowedIds) return { Data: [], TotalCount: 0, PageNumber: 1, PageSize: 25 };

  const page = Math.max(1, Number(dto.PageNumber) || 1);
  const limit = Math.max(1, Math.min(200, Number(dto.PageSize) || 25));
  const offset = (page - 1) * limit;
  const filters = ["d.is_deleted = 0"];
  const replacements = { offset, limit };

  if (!actor.isSuperAdmin) {
    filters.push("d.company_id = :companyId");
    replacements.companyId = actor.companyId;
  }
  if (!actor.isAdmin || dto.user_id) {
    if (!allowedIds.length) return { Data: [], TotalCount: 0, PageNumber: page, PageSize: limit };
    filters.push("d.user_id IN (:userIds)");
    replacements.userIds = allowedIds;
  }
  if (dto.devicetypeId && Number(dto.devicetypeId) > 0) {
    filters.push("d.fk_device_type_id = :devTypeId");
    replacements.devTypeId = Number(dto.devicetypeId);
  }
  const search = String(dto.SearchTerm || "").trim();
  if (search) {
    filters.push("(d.uid LIKE :q OR d.imei LIKE :q OR d.iccid LIKE :q OR ISNULL(u.device_sno, '') LIKE :q OR ISNULL(si.integrator_name, '') LIKE :q)");
    replacements.q = `%${search}%`;
  }
  const whereSql = filters.join(" AND ");

  const [countRow] = await sequelize.query(
    `SELECT COUNT(*) AS TotalCount
     FROM portal_device_master d
     INNER JOIN device_upload_master u ON d.device_id = u.fk_device_id
     INNER JOIN sim_master s ON d.iccid = s.iccid
     INNER JOIN sim_integrator_master si ON s.fk_integrator_code = si.integrator_code
     WHERE ${whereSql}`,
    { replacements, type: QueryTypes.SELECT }
  );

  const rows = await sequelize.query(
    `SELECT d.*, u.device_sno, u.activation_string,
            s.first_sim, s.first_tsp, s.first_status, s.second_sim, s.second_tsp, s.second_status,
            s.card_state, s.card_status, s.activated_date, s.valid_till_date, s.fk_integrator_code,
            si.integrator_name, c.name AS CompanyName,
            CONCAT(um.first_name, ' ', ISNULL(um.last_name, '')) AS OwnerName
     FROM portal_device_master d
     INNER JOIN device_upload_master u ON d.device_id = u.fk_device_id
     INNER JOIN sim_master s ON d.iccid = s.iccid
     INNER JOIN sim_integrator_master si ON s.fk_integrator_code = si.integrator_code
     LEFT JOIN company_master c ON d.company_id = c.id
     LEFT JOIN user_master um ON d.user_id = um.id
     WHERE ${whereSql}
     ORDER BY d.device_id DESC
     OFFSET :offset ROWS FETCH NEXT :limit ROWS ONLY`,
    { replacements, type: QueryTypes.SELECT }
  );

  return {
    Data: rows.map((r) => ({ ...r, sim_duration: computeSimDuration(r.activated_date, r.valid_till_date) })),
    TotalCount: countRow?.TotalCount || 0,
    PageNumber: page,
    PageSize: limit,
  };
};

export const getUserDeviceInventory = async (dto = {}, actor, allMode = false) => {
  const allowedIds = await resolveAccessibleUserIds(actor, dto.user_id || null, dto.company_id || null);
  if (!allowedIds) return { TotalRecords: 0, PageNumber: 1, PageSize: 25, Records: [] };

  const page = Math.max(1, Number(dto.PageNumber) || 1);
  const limit = Math.max(1, Math.min(200, Number(dto.PageSize) || 25));
  const offset = (page - 1) * limit;
  const simJoin = allMode ? "d.iccid = s.iccid" : "d.device_id = s.fk_product_id";
  const filters = ["d.is_deleted = 0"];
  const replacements = { offset, limit };

  if (!actor.isSuperAdmin) {
    filters.push("d.company_id = :companyId");
    replacements.companyId = actor.companyId;
  }
  if (!actor.isAdmin || dto.user_id) {
    if (!allowedIds.length) return { TotalRecords: 0, PageNumber: page, PageSize: limit, Records: [] };
    filters.push("d.user_id IN (:userIds)");
    replacements.userIds = allowedIds;
  }
  if (dto.devicetypeId && Number(dto.devicetypeId) > 0) {
    filters.push("d.fk_device_type_id = :devTypeId");
    replacements.devTypeId = Number(dto.devicetypeId);
  }
  const search = String(dto.SearchTerm || "").trim();
  if (search) {
    filters.push("(d.imei LIKE :q OR d.iccid LIKE :q OR d.uid LIKE :q OR ISNULL(si.integrator_name, '') LIKE :q)");
    replacements.q = `%${search}%`;
  }
  const whereSql = filters.join(" AND ");

  const [countRow] = await sequelize.query(
    `SELECT COUNT(*) AS TotalRecords
     FROM portal_device_master d
     INNER JOIN device_upload_master u ON d.device_id = u.fk_device_id
     INNER JOIN sim_master s ON ${simJoin}
     INNER JOIN sim_integrator_master si ON s.fk_integrator_code = si.integrator_code
     WHERE ${whereSql}`,
    { replacements, type: QueryTypes.SELECT }
  );

  const rows = await sequelize.query(
    `SELECT d.*, u.device_sno, u.activation_string, s.card_state, s.card_status, s.first_sim, s.first_tsp,
            s.activated_date, s.valid_till_date, si.integrator_name
     FROM portal_device_master d
     INNER JOIN device_upload_master u ON d.device_id = u.fk_device_id
     INNER JOIN sim_master s ON ${simJoin}
     INNER JOIN sim_integrator_master si ON s.fk_integrator_code = si.integrator_code
     WHERE ${whereSql}
     ORDER BY d.device_id DESC
     OFFSET :offset ROWS FETCH NEXT :limit ROWS ONLY`,
    { replacements, type: QueryTypes.SELECT }
  );

  return { TotalRecords: countRow?.TotalRecords || 0, PageNumber: page, PageSize: limit, Records: rows };
};

export const getDeviceListByUserHierarchy = async (dto = {}, actor) => {
  const allowedIds = await resolveAccessibleUserIds(actor, dto.user_id || null, dto.company_id || null);
  if (!allowedIds) return { Data: [], TotalCount: 0, PageNumber: 1, PageSize: 25 };

  const page = Math.max(1, Number(dto.PageNumber) || 1);
  const limit = Math.max(1, Math.min(200, Number(dto.PageSize) || 25));
  const offset = (page - 1) * limit;
  const filters = ["d.is_deleted = 0"];
  const replacements = { offset, limit };

  if (!actor.isSuperAdmin) {
    filters.push("d.company_id = :companyId");
    replacements.companyId = actor.companyId;
  }
  if (!actor.isAdmin || dto.user_id) {
    if (!allowedIds.length) return { Data: [], TotalCount: 0, PageNumber: page, PageSize: limit };
    filters.push("(d.user_id IN (:userIds) OR d.assigned_by_user_id IN (:userIds))");
    replacements.userIds = allowedIds;
  }
  const search = String(dto.SearchTerm || "").trim();
  if (search) {
    filters.push("(d.uid LIKE :q OR d.imei LIKE :q OR d.iccid LIKE :q)");
    replacements.q = `%${search}%`;
  }
  const whereSql = filters.join(" AND ");

  const [countRow] = await sequelize.query(
    `SELECT COUNT(*) AS TotalCount FROM portal_device_master d WHERE ${whereSql}`,
    { replacements, type: QueryTypes.SELECT }
  );

  const rows = await sequelize.query(
    `SELECT d.*, u.device_sno, u.activation_string,
            s.first_sim, s.first_tsp, s.first_status, s.second_sim, s.second_tsp, s.second_status,
            s.card_state, s.card_status, s.activated_date, s.valid_till_date, s.fk_integrator_code,
            si.integrator_name, c.name AS CompanyName,
            CONCAT(um.first_name, ' ', ISNULL(um.last_name, '')) AS OwnerName, up.org_name AS OwnerOrg,
            mk.device_make_name, md.device_model_name, b.BackendName
     FROM portal_device_master d
     INNER JOIN device_upload_master u ON d.device_id = u.fk_device_id
     INNER JOIN sim_master s ON d.device_id = s.fk_product_id
     INNER JOIN sim_integrator_master si ON s.fk_integrator_code = si.integrator_code
     LEFT JOIN company_master c ON d.company_id = c.id
     LEFT JOIN user_master um ON d.user_id = um.id
     LEFT JOIN user_profile up ON um.id = up.user_id
     LEFT JOIN master_device_make mk ON d.fk_device_make_id = mk.pk_device_make_id
     LEFT JOIN master_device_make_model md ON d.fk_device_model_id = md.pk_device_model_id
     LEFT JOIN Backend_Master b ON d.fk_backend_id = b.BackendId
     WHERE ${whereSql}
     ORDER BY d.device_id DESC
     OFFSET :offset ROWS FETCH NEXT :limit ROWS ONLY`,
    { replacements, type: QueryTypes.SELECT }
  );

  return {
    Data: rows.map((r) => ({ ...r, sim_duration: computeSimDuration(r.activated_date, r.valid_till_date) })),
    TotalCount: countRow?.TotalCount || 0,
    PageNumber: page,
    PageSize: limit,
  };
};

export const deviceTransfer = async ({ id, to_user_id }, actor) => {
  const line = await order_line_master.findOne({
    where: { id: Number(id), ...(actor.isSuperAdmin ? {} : { company_id: actor.companyId }) },
  });
  if (!line) return { status: 404, message: "Order line not found" };
  await line.update({
    from_user_id: line.to_user_id,
    to_user_id: to_user_id || actor.userId,
    last_update_on: new Date(),
  });
  return { status: 200, message: "Device transferred", data: line };
};

export const simProviderUpdate = async ({ device_Id, integrator_code }) => {
  const sim = await sim_master.findOne({ where: { fk_product_id: Number(device_Id) } });
  if (!sim) return { status: 404, message: "SIM not found for device" };
  await sim.update({ fk_integrator_code: Number(integrator_code), last_updated_date: new Date() });
  return { status: 200, message: "SIM provider updated", data: sim };
};

export const deviceDelete = async (items, actor) => {
  let count = 0;
  const now = new Date();
  for (const req of items || []) {
    const where = { device_id: Number(req.device_id), is_deleted: false };
    if (!actor.isSuperAdmin) where.company_id = actor.companyId;
    const dev = await portal_device_master.findOne({ where });
    if (dev) {
      await dev.update({ is_active: false, is_deleted: true, deleted_by: actor.userId, updated_date: now });
      count++;
    }
  }
  return count ? { status: 200, message: `${count} device(s) deleted` } : { status: 404, message: "No matching devices found" };
};

export const removeDeviceData = async (deviceId, actor) => {
  const where = { device_id: Number(deviceId) };
  if (!actor.isSuperAdmin) where.company_id = actor.companyId;
  const dev = await portal_device_master.findOne({ where });
  if (!dev) return { status: 404, message: "Device not found" };

  await sequelize.transaction(async (transaction) => {
    await portal_device_master_delete_log.create(
      {
        device_id: dev.device_id,
        uid: dev.uid,
        imei: dev.imei,
        iccid: dev.iccid,
        company_id: dev.company_id,
        user_id: dev.user_id,
        assigned_by_user_id: dev.assigned_by_user_id,
        fk_device_type_id: dev.fk_device_type_id,
        created_date: dev.created_date,
        updated_date: dev.updated_date,
        is_active: dev.is_active,
        is_deleted: dev.is_deleted,
        ref_no: dev.ref_no,
        fk_device_make_id: dev.fk_device_make_id,
        fk_device_model_id: dev.fk_device_model_id,
        fk_sim_type_id: dev.fk_sim_type_id,
        deleted_by: actor.userId,
        deleted_date: new Date(),
      },
      { transaction }
    );
    await device_upload_master.destroy({ where: { fk_device_id: dev.device_id }, transaction });
    await sim_master.destroy({ where: { fk_product_id: dev.device_id }, transaction });
    await cust_device_master.destroy({ where: { fk_device_id: dev.device_id }, transaction });
    await dev.destroy({ transaction });
  });
  return { status: 200, message: "Device permanently removed" };
};

const archiveAndReassignToParent = async (dev, actor, transaction) => {
  const now = new Date();
  const nextOwner = dev.assigned_by_user_id || actor.userId;
  await dev.update(
    {
      user_id: nextOwner,
      assigned_by_user_id: null,
      updated_date: now,
      updated_by: actor.userId,
    },
    { transaction }
  );
  await portal_device_master_log.create(
    {
      fk_device_id: dev.device_id,
      uid: dev.uid,
      imei: dev.imei,
      iccid: dev.iccid,
      company_id: dev.company_id,
      user_id: dev.user_id,
      assigned_by_user_id: dev.assigned_by_user_id,
      fk_device_type_id: dev.fk_device_type_id,
      created_date: now,
      updated_date: now,
      is_active: dev.is_active,
      is_deleted: dev.is_deleted,
      ref_no: dev.ref_no,
      fk_device_make_id: dev.fk_device_make_id,
      fk_device_model_id: dev.fk_device_model_id,
      fk_sim_type_id: dev.fk_sim_type_id,
    },
    { transaction }
  );
  await deLinkDeviceWithCustomer(dev.device_id, actor.userId, transaction);
};

export const deviceUnlink = async (items, actor) => {
  let updated = 0;
  await sequelize.transaction(async (transaction) => {
    for (const item of items || []) {
      const dev = await portal_device_master.findOne({
        where: { device_id: Number(item.device_id), ...(actor.isSuperAdmin ? {} : { company_id: actor.companyId }) },
        transaction,
      });
      if (!dev) continue;
      await archiveAndReassignToParent(dev, actor, transaction);
      updated++;
    }
  });
  return updated ? { status: 200, message: `${updated} device(s) unlinked` } : { status: 404, message: "No devices unlinked" };
};

export const deviceUnlinkValidate = async (items, actor) => {
  let invalidCount = 0;
  for (const item of items || []) {
    const dev = await portal_device_master.findOne({
      where: { device_id: Number(item.device_id), ...(actor.isSuperAdmin ? {} : { company_id: actor.companyId }) },
      raw: true,
    });
    if (!dev || String(dev.user_id).toLowerCase() !== String(item.user_id || actor.userId).toLowerCase()) {
      invalidCount++;
    }
  }
  return invalidCount > 0
    ? { status: 400, message: `${invalidCount} device(s) failed ownership validation` }
    : { status: 200, message: "All devices validated for unlink" };
};

export const deviceUnlinkValidateBulk = async ({ user_id, imeiList }, actor) => {
  const targetUserId = user_id || actor.userId;
  if (!Array.isArray(imeiList) || !imeiList.length) {
    return { status: 400, message: "imeiList is required" };
  }

  let invalidCount = 0;
  const validated = [];
  for (const entry of imeiList) {
    const imei = String(entry.imei_no || "").trim();
    if (!imei || imei.length <= 10) {
      invalidCount++;
      validated.push({ ...entry, d_status: false, remarks: "Invalid IMEI" });
      continue;
    }
    const dev = await portal_device_master.findOne({
      where: { imei, ...(actor.isSuperAdmin ? {} : { company_id: actor.companyId }) },
      raw: true,
    });
    if (!dev) {
      invalidCount++;
      validated.push({ ...entry, d_status: false, remarks: "IMEI not found" });
      continue;
    }
    if (String(dev.user_id).toLowerCase() !== String(targetUserId).toLowerCase()) {
      invalidCount++;
      validated.push({ ...entry, d_status: false, remarks: "Device not owned by target user" });
      continue;
    }
    validated.push({ ...entry, d_status: true, remarks: "Valid" });
  }
  return {
    status: invalidCount > 0 ? 400 : 200,
    message: invalidCount > 0 ? "Validation found invalid IMEIs" : "All IMEIs valid",
    data: validated,
  };
};

export const deviceUnlinkBulk = async ({ user_id, imeiList }, actor) => {
  const targetUserId = user_id || actor.userId;
  let successCount = 0;
  const invalidImeis = [];

  await sequelize.transaction(async (transaction) => {
    for (const entry of imeiList || []) {
      const imei = String(entry.imei_no || "").trim();
      const dev = imei
        ? await portal_device_master.findOne({
            where: { imei, ...(actor.isSuperAdmin ? {} : { company_id: actor.companyId }) },
            transaction,
          })
        : null;
      if (!dev) {
        invalidImeis.push({ imei_no: imei, remarks: "IMEI not found" });
        continue;
      }
      if (String(dev.user_id).toLowerCase() !== String(targetUserId).toLowerCase()) {
        invalidImeis.push({ imei_no: imei, remarks: "Ownership mismatch" });
        continue;
      }
      await archiveAndReassignToParent(dev, actor, transaction);
      successCount++;
    }
  });

  if (successCount === 0) {
    return { status: 400, message: "No devices unlinked", data: invalidImeis };
  }
  return {
    status: 200,
    message: "Bulk unlink processed",
    data: { SuccessCount: successCount, InvalidCount: invalidImeis.length, InvalidIMEIs: invalidImeis },
  };
};
