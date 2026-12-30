import { Op, QueryTypes } from "sequelize";
import { sequelize } from "../../config/db.config.js";
import {
  portal_device_master,
  cust_device_master,
  device_activation_request,
  sim_master,
  master_plan_category,
} from "../../models/index.js";
import { asOwner, resolveAccessibleUserIds, worksForOwner } from "../../middleware/portalAuth.js";
import { parseExcelRows } from "../../utils/portalHelpers.js";
import { communicationDeviceName, withCommunicationDevices } from "../communicationService/communicationService.js";
import { productIdForModel } from "./deviceProductService.js";
import { verifySimWithTaisys } from "../../utils/taisysClient.js";

const TAISYS_SIM_TYPE = 1; // sim_integrator_master.integrator_code

/** Clears the previous SIM's details when a device gets another ICCID. */
const EMPTY_SIM_DETAILS = {
  first_imsi: null, first_tsp: null, first_sim: null, first_status: null,
  second_tsp: null, second_sim: null, second_status: null,
  card_state: "INACTIVE", card_status: null, activated_date: null, valid_till_date: null,
  sim_plan: null, singleDualStatus: null, fallBackIccid: null,
};

/** Whose stock a new device goes to: Staff always adds to its Manufacturer's stock. */
const stockOwnerId = (actor, requested) => (worksForOwner(actor) ? actor.ownerId : requested || actor.userId);

export const isAlphaNum = (s) => /^[a-zA-Z0-9]+$/.test(s);
export const isDigits = (s) => /^[0-9]+$/.test(s);

export async function validateDeviceUploadOptions(options) {
  const [match] = await sequelize.query(
    `SELECT 1 AS valid
       FROM master_device_make_model model
       JOIN master_device_make make ON make.pk_device_make_id = model.fk_device_make_id
       CROSS JOIN sim_integrator_master sim
       CROSS JOIN Backend_Master backend
      WHERE model.pk_device_model_id = :fk_device_model_id AND model.is_deleted = 0
        AND make.pk_device_make_id = :fk_device_make_id AND make.is_deleted = 0
        AND sim.integrator_code = :fk_sim_type_id AND backend.BackendId = :fk_backend_id`,
    { replacements: options, type: QueryTypes.SELECT }
  );
  return !!match;
}

function stockIdentifiers(input) {
  const { uid, imei, iccid } = input ?? {};
  if (![uid, imei, iccid].every((value) => typeof value === "string")) return null;
  const fields = { uid: uid.trim(), imei: imei.trim(), iccid: iccid.trim() };
  return /^(?:[a-z0-9]{13}|[a-z0-9]{15})$/i.test(fields.uid) &&
    /^\d{15}$/.test(fields.imei) && /^[a-z0-9]{19,20}$/i.test(fields.iccid) ? fields : null;
}

export async function singleUploadDevice(input, options, actor) {
  const fields = stockIdentifiers(input);
  if (!fields) return { status: 400, message: "Check UID, IMEI and ICCID format" };
  return addDevice({ ...fields, ...options }, actor, { newStock: true });
}

/** Own stock that is not assigned to anyone. */
async function stockScope(deviceId, actor) {
  const allowed = actor.isAdmin ? null : await resolveAccessibleUserIds(asOwner(actor));
  return {
    device_id: deviceId, is_deleted: false, assigned_by_user_id: null,
    ...(actor.isSuperAdmin ? {} : { company_id: actor.companyId }),
    ...(allowed ? { user_id: { [Op.in]: allowed } } : {}),
  };
}

/** An inactive device stays in the list but is not counted as stock, so it cannot be sent for an order. */
export async function setStockDeviceStatus(input, actor) {
  const { device_id: deviceId, is_active: isActive } = input ?? {};
  if (!Number.isSafeInteger(deviceId) || deviceId < 1) return { status: 400, message: "Invalid device ID" };
  if (typeof isActive !== "boolean") return { status: 400, message: "is_active must be true or false" };

  const scope = await stockScope(deviceId, actor);
  if (await device_activation_request.count({ where: { fk_device_id: deviceId } })) {
    return { status: 409, message: "This device is linked to a fitment record" };
  }
  // The scope inside the UPDATE stops a device that was sent to someone a moment ago
  const [updated] = await portal_device_master.update(
    { is_active: isActive, updated_by: actor.userId, updated_date: new Date() },
    { where: { ...scope, is_active: !isActive } }
  );
  if (updated !== 1) {
    return { status: 409, message: `Only an unassigned ${isActive ? "inactive" : "active"} device in your inventory can be made ${isActive ? "active" : "inactive"}. Refresh the list` };
  }
  return { status: 200, message: `Device is now ${isActive ? "active" : "inactive"}` };
}

export async function changeStockDevice(input, actor, options = null) {
  const deviceId = input?.device_id;
  if (!Number.isSafeInteger(deviceId) || deviceId < 1) return { status: 400, message: "Invalid device ID" };

  const fields = options ? stockIdentifiers(input) : null;
  if (options && !fields) return { status: 400, message: "Check UID, IMEI and ICCID format" };

  const scope = { ...(await stockScope(deviceId, actor)), is_active: true };

  // A changed Taisys ICCID gets fresh SIM details, or blank ones when Taisys does not confirm it; fetched before the transaction so no lock waits on Taisys.
  let simDetails = {};
  if (fields && Number(options.fk_sim_type_id) === TAISYS_SIM_TYPE) {
    const current = await portal_device_master.findOne({ where: scope, attributes: ["iccid"], raw: true });
    if (current && current.iccid !== fields.iccid) {
      simDetails = { ...EMPTY_SIM_DETAILS, ...(await verifySimWithTaisys(fields.iccid)).details };
    }
  }

  return sequelize.transaction(async (transaction) => {
    const device = await portal_device_master.findOne({ where: scope, raw: true, transaction });
    const unavailable = { status: 409, message: "Only available devices in your inventory can be edited or deleted" };
    if (!device) return unavailable;

    const linked = await device_activation_request.count({ where: { fk_device_id: deviceId }, transaction });
    if (linked) return { status: 409, message: "This device is linked to a fitment record" };

    if (fields) {
      const duplicate = await portal_device_master.findOne({
        where: { device_id: { [Op.ne]: deviceId }, [Op.or]: Object.entries(fields).map(([key, value]) => ({ [key]: value })) },
        attributes: ["device_id"], raw: true, transaction,
      });
      if (duplicate) return { status: 409, message: "UID, IMEI or ICCID already belongs to another device" };
    }

    const now = new Date();
    const changes = fields
      ? { ...fields, ...options, updated_by: actor.userId, updated_date: now }
      : { is_deleted: true, is_active: false, deleted_by: actor.userId, updated_date: now };
    const sameModel = fields && Number(device.fk_device_model_id) === options.fk_device_model_id;
    const update = async () => {
      if (fields && !(sameModel && device.fk_device_type_id)) {
        changes.fk_device_type_id = await productIdForModel(options.fk_device_model_id, transaction);
      }
      return portal_device_master.update(changes, {
        where: { ...scope, user_id: device.user_id, updated_date: device.updated_date }, transaction,
      });
    };
    const newImei = fields && fields.imei !== device.imei;
    const [updated] = newImei
      ? await withCommunicationDevices([{
          imei: fields.imei, sim_no: fields.iccid,
          device_name: await communicationDeviceName({ modelId: options.fk_device_model_id, productId: sameModel ? device.fk_device_type_id : null }),
        }], update)
      : await update();
    if (updated !== 1) return unavailable;

    if (fields) {
      await sim_master.update({
        iccid: fields.iccid, fk_integrator_code: options.fk_sim_type_id, fk_backend_id: options.fk_backend_id, last_updated_date: now, ...simDetails,
      }, { where: { fk_product_id: deviceId, iccid: device.iccid }, transaction });
      return { status: 200, message: "Device updated" };
    }

    await cust_device_master.update({ is_active: false, deleted_by: actor.userId, deleted_date: now }, {
      where: { fk_device_id: deviceId, is_active: true }, transaction,
    });
    return { status: 200, message: "Device deleted" };
  });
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

  // The device is saved even when Taisys does not confirm the SIM; its details then stay blank until a later SIM sync.
  let simDetails = {};
  if (Number(dto.fk_sim_type_id) === TAISYS_SIM_TYPE) {
    simDetails = (await verifySimWithTaisys(iccid)).details ?? {};
  }

  const targetCompanyId = dto.company_id && actor.isSuperAdmin ? dto.company_id : actor.companyId;
  const ownerUserId = stockOwnerId(actor, dto.user_id);
  const now = new Date();

  const device_name = await communicationDeviceName({ modelId: dto.fk_device_model_id, productId: dto.fk_device_type_id });
  const device = await withCommunicationDevices([{ imei, device_name, sim_no: iccid }], () => sequelize.transaction(async (transaction) => {
    const dev = await portal_device_master.create(
      {
        uid,
        imei,
        iccid,
        company_id: targetCompanyId,
        user_id: ownerUserId,
        assigned_by_user_id: newStock ? null : actor.userId,
        fk_device_type_id: dto.fk_device_type_id ?? (dto.fk_device_model_id ? await productIdForModel(dto.fk_device_model_id, transaction) : null),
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
        ...simDetails,
      },
      { transaction }
    );

    await cust_device_master.create(
      {
        company_id: targetCompanyId,
        fk_device_id: dev.device_id,
        fk_assigned_by_user_id: actor.ownerId,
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
  }));

  return { status: 201, message: "Device added successfully", data: device };
};

/** Fetches Taisys SIM details for valid rows, by ICCID. A failed lookup is only logged; the row stays valid. */
const fetchSimDetails = async (items) => {
  const queue = items.filter((x) => x.remarks === "Valid");
  const simDetails = new Map();
  let down = null;
  const worker = async () => {
    while (queue.length) {
      const item = queue.shift();
      const sim = down || (await verifySimWithTaisys(item.iccid));
      if (sim.unreachable) down = sim; // do not wait for a timeout on every remaining row
      if (sim.details) simDetails.set(item.iccid, sim.details);
    }
  };
  await Promise.all(Array.from({ length: 10 }, worker));
  return simDetails;
};

export const verifyUploadDeviceData = async (fileBuffer, params, actor) => {
  const { fk_make_id, fk_model_id, fk_sim_type_id, backend_id } = params;
  if (!fk_make_id || !fk_model_id || !fk_sim_type_id || !backend_id) {
    return { status: 400, message: "Device make, model, sim type and backend are required" };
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
    user_id: stockOwnerId(actor, params.user_id),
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
  const simDetails = Number(fk_sim_type_id) === TAISYS_SIM_TYPE ? await fetchSimDetails(items) : new Map();

  return {
    status: 200,
    message: items.some((x) => x.remarks !== "Valid") ? "Validation completed with errors" : "All rows valid",
    data: items,
    simDetails,
  };
};

export const bulkUploadDevice = async (fileBuffer, params, actor) => {
  const verified = await verifyUploadDeviceData(fileBuffer, params, actor);
  if (verified.status !== 200) return verified;

  const validRows = verified.data.filter((x) => x.remarks === "Valid");
  if (!validRows.length) {
    return { status: 400, message: "No valid unique devices to upload", data: verified.data };
  }

  const now = new Date();
  const device_name = await communicationDeviceName({ modelId: params.fk_model_id });
  const onServer = validRows.map(({ imei, iccid }) => ({ imei, device_name, sim_no: iccid }));
  const createdDevices = await withCommunicationDevices(onServer, () => sequelize.transaction(async (transaction) => {
    const list = [];
    const productId = await productIdForModel(Number(params.fk_model_id), transaction);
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
          fk_device_type_id: productId,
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
          ...verified.simDetails.get(item.iccid),
        },
        { transaction }
      );
      await cust_device_master.create(
        {
          company_id: item.company_id,
          fk_device_id: dev.device_id,
          fk_assigned_by_user_id: actor.ownerId,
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
  }));

  return {
    status: 201,
    message: `Inserted ${createdDevices.length} records`,
    data: {
      insertedCount: createdDevices.length,
      devices: createdDevices.map((d) => ({
        device_id: d.device_id,
        uid: d.uid,
        imei: d.imei,
        iccid: d.iccid,
        ref_no: d.ref_no,
      })),
    },
  };
};

export const getDeviceList = async (dto = {}, actor, { exportAll = false } = {}) => {
  // The screen always asks for the login user's own devices; for Staff that is its Manufacturer's stock.
  const ownList = worksForOwner(actor) && String(dto.user_id ?? "").toLowerCase() === actor.userId.toLowerCase();
  const allowedIds = ownList
    ? [actor.ownerId, actor.userId]
    : await resolveAccessibleUserIds(asOwner(actor), dto.user_id || null, dto.company_id || null);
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
