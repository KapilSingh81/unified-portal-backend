import { Op, QueryTypes } from "sequelize";
import { isUuid } from "../../utils/validate.js";
import { sequelize } from "../../config/db.config.js";
import { cust_device_master, portal_device_master, userModel } from "../../models/index.js";
import { asOwner, resolveAccessibleUserIds, worksForOwner } from "../../middleware/portalAuth.js";
import { isExternalRole, roleIdsWhere } from "../../utils/userType.js";
import { isStaffForOwner } from "../masterService/vehicleMasterService.js";
import { linkDeviceWithCustomer } from "../../utils/portalHelpers.js";
import { USER_ROLE, withRoleName } from "../../utils/helper.js";
import { INVENTORY_REPORT } from "../../models/device/inventoryDashboardDto.js";

// Stage depends on who is looking: a device held by the viewer is Available to them, even when a parent
// assigned it. It is Assigned once it is with someone else (:viewerId = logged-in user, for Staff its Manufacturer).
const AVAILABLE_SQL = "(d.assigned_by_user_id IS NULL OR d.user_id = :viewerId)";
const ASSIGNED_SQL = "(d.assigned_by_user_id IS NOT NULL AND (d.user_id IS NULL OR d.user_id <> :viewerId))";

export const getInventoryDashboard = async (dto = {}, actor, { exportAll = false } = {}) => {
  const allowedIds = await resolveAccessibleUserIds(asOwner(actor), dto.user_id || null, dto.company_id || null);
  if (!allowedIds) {
    return { Summary: { total: 0, assigned: 0, unassigned: 0, expired_device: 0 }, Data: [], TotalCount: 0, PageNumber: 1, PageSize: 25 };
  }

  const filters = ["d.is_deleted = 0", "d.is_active = 1"];
  const replacements = { viewerId: actor.ownerId };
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
    // Staff owns no stock: selecting it lists the devices it uploaded or transferred
    const staffWork = dto.user_id && (await isStaffForOwner(allowedIds[0]))
      ? " OR EXISTS (SELECT 1 FROM cust_device_master w WHERE w.fk_device_id = d.device_id AND w.created_by IN (:userIds))"
      : "";
    filters.push(`(d.user_id IN (:userIds) OR d.assigned_by_user_id IN (:userIds)${staffWork})`);
    replacements.userIds = allowedIds;
  }

  const baseWhere = filters.join(" AND ");
  const [summary] = await sequelize.query(
    `SELECT COUNT(*) AS total,
            SUM(CASE WHEN ${ASSIGNED_SQL} THEN 1 ELSE 0 END) AS assigned,
            SUM(CASE WHEN ${AVAILABLE_SQL} THEN 1 ELSE 0 END) AS unassigned
     FROM portal_device_master d
     WHERE ${baseWhere}`,
    { replacements, type: QueryTypes.SELECT }
  );

  const delinkScope = actor.isAdmin ? "" : " AND d.assigned_by_user_id IN (:userIds) AND d.user_id IN (:userIds)";
  const rowFilters = [...filters];
  if (dto.ReportTypeId === INVENTORY_REPORT.ALLOCATED) rowFilters.push(ASSIGNED_SQL);
  if (dto.ReportTypeId === INVENTORY_REPORT.UNALLOCATED) rowFilters.push(AVAILABLE_SQL);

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
    `SELECT d.*, CASE WHEN ${AVAILABLE_SQL} THEN 'Available' ELSE 'Assigned' END AS device_stage,
            CAST(CASE WHEN ${ASSIGNED_SQL} ${delinkScope} THEN 1 ELSE 0 END AS bit) AS can_delink,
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

/** Direct child users; Staff transfers to the resellers and customers of its Manufacturer. */
const transferChildScope = async (actor) => {
  const company_id = actor.user?.company_id ?? actor.companyId;
  return {
    id: { [Op.ne]: actor.ownerId },
    parentId: actor.ownerId,
    company_id,
    status: true,
    is_deleted: false,
    ...(worksForOwner(actor) ? { role_id: { [Op.in]: await roleIdsWhere(company_id, isExternalRole) } } : {}),
  };
};

export async function getInventoryTransferChildren(actor) {
  const users = await userModel.findAll({
    where: await transferChildScope(actor),
    attributes: ["id", "user_name", "first_name", "last_name"],
    order: [["first_name", "ASC"], ["user_name", "ASC"]],
    include: [USER_ROLE],
    raw: true,
    nest: true,
  });
  return withRoleName(users);
}
export async function transferAvailableInventory({ deviceIds, toUserId } = {}, actor) {
  if (!Array.isArray(deviceIds) || !deviceIds.length || deviceIds.length > 100 ||
      !deviceIds.every((id) => Number.isSafeInteger(id) && id > 0) || !isUuid(toUserId)) {
    return { status: 400, message: "Select up to 100 devices and a destination user" };
  }
  const ids = [...new Set(deviceIds)];
  const allowed = await resolveAccessibleUserIds(asOwner(actor));
  const childScope = await transferChildScope(actor);
  if (!actor.isAdmin && !allowed?.length) return { status: 403, message: "Inventory access denied" };

  return sequelize.transaction(async (transaction) => {
    const target = await userModel.findOne({ where: { [Op.and]: [childScope, { id: toUserId }] }, transaction });
    if (!target) return { status: 404, message: "Select an active direct child user" };

    const devices = await portal_device_master.findAll({
      where: {
        device_id: { [Op.in]: ids }, company_id: target.company_id, is_deleted: false, is_active: true,
        // unassigned stock, or a device a parent assigned to the logged-in user (for Staff: to its Manufacturer)
        [Op.or]: [{ assigned_by_user_id: null }, { user_id: actor.ownerId }],
        ...(actor.isAdmin ? {} : { user_id: { [Op.in]: allowed } }),
      },
      raw: true,
      transaction,
    });
    if (devices.length !== ids.length || devices.some((device) => String(device.user_id).toLowerCase() === toUserId.toLowerCase())) {
      return { status: 409, message: "Select available devices and a different destination user" };
    }
    for (const device of devices) {
      const previousAssigner = device.assigned_by_user_id ?? null;
      const [updated] = await portal_device_master.update({
        assigned_by_user_id: device.user_id, user_id: toUserId, updated_by: actor.userId, updated_date: new Date(),
      }, { where: { device_id: device.device_id, user_id: device.user_id, assigned_by_user_id: previousAssigner, is_active: true, is_deleted: false }, transaction });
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

/**
 * The link that gave the device to the user it now returns to (e.g. SkyAdmin -> Sandeep, when Sandeep -> Ram is
 * delinked), or null when it was that user's own stock. It is the link just before the current one.
 */
async function findReceivedLink(device, transaction) {
  const [current, previous] = await cust_device_master.findAll({
    where: { fk_device_id: device.device_id },
    order: [["pk_assigned_id", "DESC"]],
    limit: 2,
    raw: true,
    transaction,
  });
  const same = (a, b) => String(a ?? "").toLowerCase() === String(b ?? "").toLowerCase();
  const holder = device.assigned_by_user_id;
  if (!previous || !current.is_active || !same(current.fk_assigned_by_user_id, holder) || !same(current.fk_assigned_to_user_id, device.user_id)) return null;
  if (!same(previous.fk_assigned_to_user_id, holder) || same(previous.fk_assigned_by_user_id, holder)) return null;
  return previous;
}

export async function delinkAssignedInventory({ deviceIds } = {}, actor) {
  if (!Array.isArray(deviceIds) || !deviceIds.length || deviceIds.length > 100 ||
      !deviceIds.every((id) => Number.isSafeInteger(id) && id > 0)) {
    return { status: 400, message: "Select up to 100 assigned devices" };
  }

  const ids = [...new Set(deviceIds)].sort((a, b) => a - b);
  const allowed = actor.isAdmin ? null : await resolveAccessibleUserIds(asOwner(actor));

  return sequelize.transaction(async (transaction) => {
    const devices = await portal_device_master.findAll({
      attributes: ["device_id", "company_id", "user_id", "assigned_by_user_id"],
      where: {
        device_id: { [Op.in]: ids },
        is_active: true,
        is_deleted: false,
        ...(actor.isSuperAdmin ? {} : { company_id: actor.companyId }),
        assigned_by_user_id: allowed ? { [Op.in]: allowed } : { [Op.ne]: null },
        ...(allowed ? { user_id: { [Op.in]: allowed } } : {}),
      },
      order: [["device_id", "ASC"]],
      raw: true,
      transaction,
    });

    if (devices.length !== ids.length) {
      return { status: 409, message: "A selected device is no longer assigned or is outside your delink scope. Refresh the list and try again." };
    }

    const now = new Date();
    for (const device of devices) {
      const received = await findReceivedLink(device, transaction);
      const [updated] = await portal_device_master.update({
        user_id: device.assigned_by_user_id,
        // keep the original assigner, so they can still see and delink the device
        assigned_by_user_id: received?.fk_assigned_by_user_id ?? null,
        updated_by: actor.userId,
        updated_date: now,
      }, {
        where: {
          device_id: device.device_id,
          company_id: device.company_id,
          user_id: device.user_id,
          assigned_by_user_id: device.assigned_by_user_id,
          is_active: true,
          is_deleted: false,
        },
        transaction,
      });

      if (updated !== 1) {
        const error = new Error("A selected device changed. Refresh the list and try again.");
        error.status = 409;
        throw error;
      }

      await cust_device_master.update({
        is_active: false, deleted_by: actor.userId, deleted_date: now,
      }, {
        where: {
          fk_device_id: device.device_id,
          fk_assigned_by_user_id: device.assigned_by_user_id,
          fk_assigned_to_user_id: device.user_id,
          is_active: true,
        },
        transaction,
      });

      if (received) {
        await cust_device_master.create({
          company_id: received.company_id,
          fk_device_id: received.fk_device_id,
          fk_assigned_by_user_id: received.fk_assigned_by_user_id,
          fk_assigned_to_user_id: received.fk_assigned_to_user_id,
          assigned_datetime: received.assigned_datetime,
          created_by: actor.userId,
          created_date: now,
          is_active: true,
        }, { transaction });
      }
    }

    return { status: 200, message: "Selected devices moved to Available", data: { count: devices.length } };
  });
}
