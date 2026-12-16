import { Op, QueryTypes } from "sequelize";
import { sequelize } from "../../config/db.config.js";
import {
  portal_device_master,
  cust_device_master,
  sim_master,
  master_plan_category,
} from "../../models/index.js";
import { resolveAccessibleUserIds } from "../../middleware/portalAuth.js";
import { parseExcelRows } from "../../utils/portalHelpers.js";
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
