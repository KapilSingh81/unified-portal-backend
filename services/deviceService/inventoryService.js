import { Op, QueryTypes } from "sequelize";
import { isUuid } from "../../utils/validate.js";
import { sequelize } from "../../config/db.config.js";
import { portal_device_master, master_sim_profile, userModel } from "../../models/index.js";
import { resolveAccessibleUserIds } from "../../middleware/portalAuth.js";
import { linkDeviceWithCustomer, parseExcelRows } from "../../utils/portalHelpers.js";
import { INVENTORY_REPORT } from "../../models/device/inventoryDashboardDto.js";
import { getPlanActionForSim } from "./deviceMasterService.js";

export const getInventoryDashboard = async (dto = {}, actor, { exportAll = false } = {}) => {
  const allowedIds = await resolveAccessibleUserIds(actor, dto.user_id || null, dto.company_id || null);
  if (!allowedIds) {
    return { Summary: { total: 0, assigned: 0, unassigned: 0, expired_device: 0 }, Data: [], TotalCount: 0, PageNumber: 1, PageSize: 25 };
  }

  const filters = ["d.is_deleted = 0", "d.is_active = 1"];
  const replacements = {};
  if (!actor.isSuperAdmin) {
    filters.push("d.company_id = :companyId");
    replacements.companyId = actor.companyId;
  } else if (dto.company_id) {
    filters.push("d.company_id = :companyId");
    replacements.companyId = dto.company_id;
  }
  if (!actor.isAdmin || dto.user_id) {
    if (!allowedIds.length) {
      return { Summary: { total: 0, assigned: 0, unassigned: 0, expired_device: 0 }, Data: [], TotalCount: 0, PageNumber: 1, PageSize: 25 };
    }
    filters.push("(d.user_id IN (:userIds) OR d.assigned_by_user_id IN (:userIds))");
    replacements.userIds = allowedIds;
  }

  const baseWhere = filters.join(" AND ");
  const [summary] = await sequelize.query(
    `SELECT COUNT(*) AS total,
            SUM(CASE WHEN d.assigned_by_user_id IS NOT NULL THEN 1 ELSE 0 END) AS assigned,
            SUM(CASE WHEN d.assigned_by_user_id IS NULL THEN 1 ELSE 0 END) AS unassigned
     FROM portal_device_master d
     WHERE ${baseWhere}`,
    { replacements, type: QueryTypes.SELECT }
  );

  const rowFilters = [...filters];
  if (dto.ReportTypeId === INVENTORY_REPORT.ALLOCATED) rowFilters.push("d.assigned_by_user_id IS NOT NULL");
  if (dto.ReportTypeId === INVENTORY_REPORT.UNALLOCATED) rowFilters.push("d.assigned_by_user_id IS NULL");

  const search = String(dto.SearchTerm || "").trim();
  if (search) {
    rowFilters.push("(d.uid LIKE :q OR d.imei LIKE :q OR d.iccid LIKE :q)");
    replacements.q = `${search}%`;
  }

  const page = Math.max(1, Number(dto.PageNumber) || 1);
  const limit = Math.max(1, Math.min(200, Number(dto.PageSize) || 25));
  const offset = (page - 1) * limit;
  const whereSql = rowFilters.join(" AND ");

  const [countRow] = await sequelize.query(
    `SELECT COUNT(*) AS TotalCount FROM portal_device_master d WHERE ${whereSql}`,
    { replacements, type: QueryTypes.SELECT }
  );

  const rows = await sequelize.query(
    `SELECT d.*, CASE WHEN d.assigned_by_user_id IS NULL THEN 'Available' ELSE 'Assigned' END AS device_stage,
            u.device_sno, u.activation_string, assignment.assigned_datetime AS assigned_at,
            s.first_sim, s.first_tsp, s.card_state, s.card_status, s.activated_date, s.valid_till_date, s.fk_integrator_code,
            si.integrator_name, c.name AS CompanyName,
            CONCAT(um.first_name, ' ', ISNULL(um.last_name, '')) AS OwnerName, up.org_name AS OwnerOrg,
            CONCAT(ab.first_name, ' ', ISNULL(ab.last_name, '')) AS AssignedByName,
            mk.device_make_name, md.device_model_name, b.BackendName
     FROM portal_device_master d
     OUTER APPLY (
       SELECT TOP (1) upload.device_sno, upload.activation_string
       FROM device_upload_master upload
       WHERE upload.fk_device_id = d.device_id
       ORDER BY upload.pk_upload_id DESC
     ) u
     OUTER APPLY (
       SELECT TOP (1) sim.first_sim, sim.first_tsp, sim.card_state, sim.card_status,
              sim.activated_date, sim.valid_till_date, sim.fk_integrator_code
       FROM sim_master sim
       WHERE sim.fk_product_id = d.device_id
       ORDER BY CASE WHEN sim.iccid = d.iccid THEN 0 ELSE 1 END, sim.sim_id DESC
     ) s
     LEFT JOIN sim_integrator_master si ON s.fk_integrator_code = si.integrator_code
     OUTER APPLY (
       SELECT TOP (1) link.assigned_datetime
       FROM cust_device_master link
       WHERE link.fk_device_id = d.device_id AND link.is_active = 1
         AND link.fk_assigned_to_user_id = d.user_id AND d.assigned_by_user_id IS NOT NULL
       ORDER BY link.pk_assigned_id DESC
     ) assignment
     LEFT JOIN company_master c ON d.company_id = c.id
     LEFT JOIN user_master um ON d.user_id = um.id
     LEFT JOIN user_profile up ON um.id = up.user_id
     LEFT JOIN user_master ab ON d.assigned_by_user_id = ab.id
     LEFT JOIN master_device_make mk ON d.fk_device_make_id = mk.pk_device_make_id
     LEFT JOIN master_device_make_model md ON d.fk_device_model_id = md.pk_device_model_id
     LEFT JOIN Backend_Master b ON d.fk_backend_id = b.BackendId
     WHERE ${whereSql}
     ORDER BY d.device_id DESC
     ${exportAll ? "" : "OFFSET :offset ROWS FETCH NEXT :limit ROWS ONLY"}`,
    { replacements: { ...replacements, offset, limit }, type: QueryTypes.SELECT }
  );

  return {
    Summary: {
      total: Number(summary?.total || 0),
      assigned: Number(summary?.assigned || 0),
      unassigned: Number(summary?.unassigned || 0),
      expired_device: 0,
    },
    Data: rows,
    TotalCount: countRow?.TotalCount || 0,
    PageNumber: page,
    PageSize: limit,
  };
};

export const getSimStatusDashboard = async (actor, simTypeId = 0) => {
  const allowedIds = await resolveAccessibleUserIds(actor);
  if (!allowedIds?.length) {
    return { Inactive: 0, Suspended: 0, Terminated: 0, Expired: 0, ExpiredSoon: 0, Live: 0, LiveOther: 0, Allcount: 0 };
  }

  const simType = Number(simTypeId || 0);
  const filters = ["d.is_deleted = 0", "s.filter_key IS NOT NULL"];
  const replacements = { simType };

  if (!actor.isSuperAdmin) {
    filters.push("d.company_id = :companyId");
    replacements.companyId = actor.companyId;
  }
  if (!actor.isAdmin) {
    filters.push("d.user_id IN (:userIds)");
    replacements.userIds = allowedIds;
  }
  if (simType > 0) filters.push("s.fk_integrator_code = :simType");

  const rows = await sequelize.query(
    `SELECT UPPER(ISNULL(s.filter_key, 'OTHER')) AS k, COUNT(*) AS cnt
     FROM portal_device_master d
     INNER JOIN sim_master s ON d.device_id = s.fk_product_id
     WHERE ${filters.join(" AND ")}
     GROUP BY UPPER(ISNULL(s.filter_key, 'OTHER'))`,
    { replacements, type: QueryTypes.SELECT }
  );

  const map = new Map(rows.map((r) => [r.k, Number(r.cnt)]));
  const all = [...map.values()].reduce((a, b) => a + b, 0);

  if (simType === 2) {
    return {
      Inactive: map.get("INACTIVE") || 0,
      Expired: map.get("EXPIRED") || 0,
      ExpiredSoon: map.get("SUSPENDED") || 0,
      Live: map.get("ACTIVE") || 0,
      LiveOther: map.get("OTHER") || 0,
      Allcount: all,
    };
  }

  return {
    Inactive: map.get("INACTIVE") || 0,
    Suspended: map.get("SUSPENDED") || 0,
    Terminated: map.get("TERMINATED") || 0,
    Expired: map.get("REACTIVATION") || 0,
    ExpiredSoon: map.get("RENEWAL") || 0,
    Live: map.get("LIVE") || 0,
    LiveOther: map.get("OTHER") || 0,
    Allcount: all,
  };
};

export const simInventoryDashboard = async (dto = {}, actor) => {
  const allowedIds = await resolveAccessibleUserIds(actor, dto.user_id || null, dto.company_id || null);
  if (!allowedIds?.length) return { Data: [], TotalCount: 0, PageNumber: 1, PageSize: 25 };

  const simType = Number(dto.sim_type_id || 1);
  const statusMap =
    simType === 2
      ? { 1: "INACTIVE", 4: "SUSPENDED", 5: "ACTIVE", 6: "EXPIRED", 7: "OTHER" }
      : { 1: "INACTIVE", 4: "RENEWAL", 5: "LIVE", 6: "REACTIVATION", 7: "OTHER" };

  const filters = ["d.is_deleted = 0", "s.fk_integrator_code = :simType", "s.filter_key IS NOT NULL"];
  const replacements = { simType };

  if (!actor.isSuperAdmin) {
    filters.push("d.company_id = :companyId");
    replacements.companyId = actor.companyId;
  }
  if (!actor.isAdmin || dto.user_id) {
    filters.push("d.user_id IN (:userIds)");
    replacements.userIds = allowedIds;
  }

  const targetStatus = statusMap[Number(dto.SimStatusType)];
  if (targetStatus) {
    filters.push("UPPER(s.filter_key) = :targetStatus");
    replacements.targetStatus = targetStatus;
  }

  const search = String(dto.SearchTerm || "").trim();
  if (search) {
    filters.push("(d.imei LIKE :q OR d.iccid LIKE :q)");
    replacements.q = `%${search}%`;
  }

  const page = Math.max(1, Number(dto.PageNumber) || 1);
  const limit = Math.max(1, Math.min(200, Number(dto.PageSize) || 25));
  const offset = (page - 1) * limit;
  const whereSql = filters.join(" AND ");

  const [countRow] = await sequelize.query(
    `SELECT COUNT(*) AS TotalCount
     FROM portal_device_master d
     INNER JOIN sim_master s ON d.device_id = s.fk_product_id
     WHERE ${whereSql}`,
    { replacements, type: QueryTypes.SELECT }
  );

  const rows = await sequelize.query(
    `SELECT d.*, CASE WHEN d.assigned_by_user_id IS NULL THEN 'Available' ELSE 'Assigned' END AS device_stage,
            u.device_sno, u.activation_string,
            s.first_sim, s.first_tsp, s.first_status, s.second_sim, s.second_tsp, s.second_status,
            s.card_state, s.card_status, s.activated_date, s.valid_till_date, s.fk_integrator_code, s.filter_key,
            si.integrator_name, c.name AS CompanyName,
            CONCAT(um.first_name, ' ', ISNULL(um.last_name, '')) AS OwnerName, up.org_name AS OwnerOrg,
            mk.device_make_name, md.device_model_name, b.BackendName
     FROM portal_device_master d
     LEFT JOIN device_upload_master u ON d.device_id = u.fk_device_id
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
    { replacements: { ...replacements, offset, limit }, type: QueryTypes.SELECT }
  );

  const enriched = [];
  for (const r of rows) {
    const profile =
      r.first_tsp && r.second_tsp
        ? await master_sim_profile.findOne({
            where: { first_sim_profile: r.first_tsp, second_sim_profile: r.second_tsp, Deleted: false },
            raw: true,
          })
        : null;
    const plan = Number(r.fk_integrator_code) === 1 ? await getPlanActionForSim(r) : null;
    enriched.push({
      ...r,
      sim_profile: profile,
      plan_service: plan || "No Service",
      owner_id: r.user_id,
      owner_name: r.OwnerOrg || r.OwnerName || r.CompanyName || "",
    });
  }

  return { Data: enriched, TotalCount: countRow?.TotalCount || 0, PageNumber: page, PageSize: limit };
};

export const transferInventory = async (items, actor) => {
  const now = new Date();
  await sequelize.transaction(async (transaction) => {
    for (const item of items || []) {
      const targetUserId = item.to_user_id;
      if (!targetUserId) continue;
      const dev = await portal_device_master.findOne({
        where: {
          device_id: Number(item.device_id),
          ...(actor.isSuperAdmin ? {} : { company_id: actor.companyId }),
        },
        transaction,
      });
      if (!dev) continue;
      const previousOwner = dev.user_id;
      await dev.update(
        {
          assigned_by_user_id: previousOwner,
          user_id: targetUserId,
          updated_by: actor.userId,
          updated_date: now,
        },
        { transaction }
      );
      await linkDeviceWithCustomer(dev.device_id, previousOwner, targetUserId, dev.company_id, actor.userId, transaction);
    }
  });
  return { status: 200, message: "Inventory transferred successfully" };
};

const transferChildScope = (actor) => ({
  id: { [Op.ne]: actor.userId },
  parentId: actor.userId,
  company_id: actor.user?.company_id ?? actor.companyId,
  status: true,
  is_deleted: false,
});

export function getInventoryTransferChildren(actor) {
  return userModel.findAll({
    where: transferChildScope(actor),
    attributes: ["id", "user_name", "first_name", "last_name"],
    order: [["first_name", "ASC"], ["user_name", "ASC"]],
    raw: true,
  });
}
export async function transferAvailableInventory({ deviceIds, toUserId } = {}, actor) {
  if (!Array.isArray(deviceIds) || !deviceIds.length || deviceIds.length > 100 ||
      !deviceIds.every((id) => Number.isSafeInteger(id) && id > 0) || !isUuid(toUserId)) {
    return { status: 400, message: "Select up to 100 devices and a destination user" };
  }
  const ids = [...new Set(deviceIds)];
  const allowed = await resolveAccessibleUserIds(actor);
  if (!actor.isAdmin && !allowed?.length) return { status: 403, message: "Inventory access denied" };

  return sequelize.transaction(async (transaction) => {
    const target = await userModel.findOne({ where: { [Op.and]: [transferChildScope(actor), { id: toUserId }] }, transaction });
    if (!target) return { status: 404, message: "Select an active direct child user" };

    const devices = await portal_device_master.findAll({
      where: {
        device_id: { [Op.in]: ids }, company_id: target.company_id, is_deleted: false, is_active: true,
        assigned_by_user_id: null, ...(actor.isAdmin ? {} : { user_id: { [Op.in]: allowed } }),
      },
      transaction,
    });
    if (devices.length !== ids.length || devices.some((device) => String(device.user_id).toLowerCase() === toUserId.toLowerCase())) {
      return { status: 409, message: "Select available devices and a different destination user" };
    }
    for (const device of devices) {
      const [updated] = await portal_device_master.update({
        assigned_by_user_id: device.user_id, user_id: toUserId, updated_by: actor.userId, updated_date: new Date(),
      }, { where: { device_id: device.device_id, user_id: device.user_id, assigned_by_user_id: null, is_active: true, is_deleted: false }, transaction });
      if (updated !== 1) {
        const error = new Error("A selected device changed. Refresh the list and try again");
        error.status = 409;
        throw error;
      }
      await linkDeviceWithCustomer(device.device_id, device.user_id, toUserId, device.company_id, actor.userId, transaction);
    }
    return { status: 200, message: "Inventory transferred successfully" };
  });
}
export const transferByList = async ({ numbers, fromUserId, toUserId }, actor) => {
  if (!Array.isArray(numbers) || numbers.length === 0) return { status: 400, message: "List is empty" };
  if (numbers.length > 5000) return { status: 400, message: "Maximum 5000 devices per transfer" };
  if (!toUserId) return { status: 400, message: "to_user_id is required" };

  const targetUser = await userModel.findOne({ where: { id: toUserId, is_deleted: false }, raw: true });
  if (!targetUser) return { status: 404, message: "Target user not found" };
  if (!actor.isSuperAdmin && targetUser.company_id !== actor.companyId) {
    return { status: 403, message: "Target user must belong to your company" };
  }

  const updatedItems = [];
  const notFoundItems = [];
  const now = new Date();

  await sequelize.transaction(async (transaction) => {
    for (const num of numbers) {
      const iccid = String(num || "").trim();
      const where = { iccid, is_deleted: false };
      if (!actor.isSuperAdmin) where.company_id = actor.companyId;
      if (fromUserId) where.user_id = fromUserId;

      const dev = await portal_device_master.findOne({ where, transaction });
      if (!dev) {
        notFoundItems.push(iccid);
        continue;
      }
      const prevOwner = dev.user_id;
      await dev.update(
        { assigned_by_user_id: prevOwner, user_id: toUserId, updated_by: actor.userId, updated_date: now },
        { transaction }
      );
      await linkDeviceWithCustomer(dev.device_id, prevOwner, toUserId, dev.company_id, actor.userId, transaction);
      updatedItems.push(iccid);
    }
  });

  return { status: 200, message: "Transfer by list completed", data: { UpdatedItems: updatedItems, NotFoundItems: notFoundItems } };
};

export const bulkTransferValidate = async (reqBody, actor) => {
  const list = reqBody.iccidList || [];
  let errorCount = 0;

  const validated = [];
  for (const entry of list) {
    const val = String(entry.iccid || "").trim();
    const matches = await portal_device_master.findAll({
      where: { imei: val, ...(actor.isSuperAdmin ? {} : { company_id: actor.companyId }) },
      raw: true,
    });
    let remark = "Valid";
    let ok = true;

    if (matches.length === 0) {
      ok = false;
      remark = "Device not found";
    } else if (matches.length > 1) {
      ok = false;
      remark = "Duplicate IMEI in database";
    } else if (reqBody.to_user_id && String(matches[0].user_id).toLowerCase() === String(reqBody.to_user_id).toLowerCase()) {
      ok = false;
      remark = "Device already assigned to target user";
    }

    if (!ok) errorCount++;
    validated.push({ ...entry, d_status: ok, remarks: remark });
  }

  return {
    status: errorCount > 0 ? 400 : 200,
    message: errorCount > 0 ? "Validation failed for some devices" : "All devices validated",
    data: validated,
  };
};

export const bulkTransferExecute = async (reqBody, actor) => {
  const imeis = (reqBody.iccidList || []).map((x) => String(x.iccid || "").trim()).filter(Boolean);
  const toUserId = reqBody.to_user_id;
  if (!imeis.length || !toUserId) return { status: 400, message: "to_user_id and iccidList are required" };

  const now = new Date();
  let count = 0;
  await sequelize.transaction(async (transaction) => {
    const devices = await portal_device_master.findAll({
      where: { imei: { [Op.in]: imeis }, ...(actor.isSuperAdmin ? {} : { company_id: actor.companyId }) },
      transaction,
    });
    for (const dev of devices) {
      const prevOwner = dev.user_id;
      await dev.update(
        { assigned_by_user_id: prevOwner, user_id: toUserId, updated_by: actor.userId, updated_date: now },
        { transaction }
      );
      await linkDeviceWithCustomer(dev.device_id, prevOwner, toUserId, dev.company_id, actor.userId, transaction);
      count++;
    }
  });
  return { status: 200, message: `${count} device(s) bulk transferred` };
};

export const bulkUploadDeviceByImei = async (fileBuffer, toUserId, actor) => {
  const rows = parseExcelRows(fileBuffer);
  const imeis = rows
    .slice(1)
    .map((r) => String(r[0] ?? "").trim())
    .filter(Boolean);
  if (!imeis.length) return { status: 400, message: "No IMEIs found in uploaded file" };

  const results = [];
  await sequelize.transaction(async (transaction) => {
    for (const imei of imeis) {
      const dev = await portal_device_master.findOne({
        where: { imei, is_active: true, is_deleted: false, ...(actor.isSuperAdmin ? {} : { company_id: actor.companyId }) },
        transaction,
      });
      if (!dev) {
        results.push({ imei, is_validate: false, remarks: "IMEI not found !" });
        continue;
      }
      if (toUserId) {
        await linkDeviceWithCustomer(dev.device_id, dev.user_id, toUserId, dev.company_id, actor.userId, transaction);
      }
      results.push({
        imei,
        device_id: dev.device_id,
        uid: dev.uid,
        iccid: dev.iccid,
        user_id: toUserId || dev.user_id,
        is_validate: true,
        remarks: "Ok",
      });
    }
  });

  return { status: 200, message: "Bulk IMEI lookup/upload completed", data: results };
};
