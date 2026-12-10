import { Op, QueryTypes } from "sequelize";
import { sequelize } from "../../config/db.config.js";
import {
  userModel,
  portal_device_master,
  sim_master,
  sim_profile_config,
  taisys_default_ip_mobile,
  taisys_activation_request_parent,
  taisys_activation_request_child,
} from "../../models/index.js";
import { resolveAccessibleUserIds } from "../../middleware/portalAuth.js";

export const generateSimWhiteRequest = async ({ userId, iccidRequests }, actor) => {
  const targetUserId = userId || actor.userId;
  const user = await userModel.findOne({ where: { id: targetUserId, is_deleted: false }, raw: true });
  if (!user || !Array.isArray(iccidRequests) || !iccidRequests.length) {
    return { status: 400, message: "Valid userId and iccidRequests are required" };
  }
  const whitelist = await taisys_default_ip_mobile.findOne({ where: { fk_user_id: user.id }, raw: true });
  let invalidCount = 0;
  const results = [];

  for (const item of iccidRequests) {
    const iccid = String(item.iccid || "").trim();
    const [dev, sim] = await Promise.all([
      portal_device_master.findOne({ where: { iccid, company_id: user.company_id }, raw: true }),
      sim_master.findOne({ where: { iccid }, raw: true }),
    ]);
    const simProfile =
      sim?.first_tsp && sim?.second_tsp
        ? await sim_profile_config.findOne({ where: { first_tsp: sim.first_tsp, second_tsp: sim.second_tsp }, raw: true })
        : null;
    const isValid = Boolean(dev && sim && simProfile && simProfile.sim_profile && simProfile.sim_plan);
    if (!isValid) invalidCount++;

    results.push({
      iccid,
      fk_user_id: user.id,
      deviceImei: dev?.imei || "",
      IP1: whitelist?.IP1 || "",
      IP2: whitelist?.IP2 || "",
      IP3: whitelist?.IP3 || "",
      IP4: whitelist?.IP4 || "",
      Mob_1: whitelist?.Mob_1 || "",
      Mob_2: whitelist?.Mob_2 || "",
      Mob_3: whitelist?.Mob_3 || "",
      Mob_4: isValid ? whitelist?.Mob_4 || "" : "Device/SIM/Profile invalid",
      Sim_Profile: simProfile?.sim_profile || "",
      PlanName: simProfile?.sim_plan || "",
      is_valid: isValid,
    });
  }

  return {
    status: invalidCount > 0 ? 400 : 200,
    message: invalidCount > 0 ? "Some ICCIDs failed validation" : "Whitelist preview ready",
    data: results,
  };
};

export const postSimWhiteRequest = async ({ userId, postData }, actor) => {
  const validItems = (postData || []).filter((x) => x.is_valid);
  if (!validItems.length) return { status: 400, message: "No valid items to submit" };

  const targetCustomer = validItems[0].fk_user_id || userId || actor.userId;
  const now = new Date();
  const stamp = `${String(now.getDate()).padStart(2, "0")}${String(now.getMonth() + 1).padStart(2, "0")}${String(now.getFullYear()).slice(-2)}${String(now.getHours()).padStart(2, "0")}${String(now.getMinutes()).padStart(2, "0")}${String(now.getSeconds()).padStart(2, "0")}${String(now.getMilliseconds()).padStart(3, "0")}`;
  const reqNo = `UD${stamp}`;

  const out = await sequelize.transaction(async (transaction) => {
    const parent = await taisys_activation_request_parent.create(
      {
        company_id: actor.companyId,
        request_date: now,
        no_of_sim: validItems.length,
        created_by: actor.userId,
        created_date: now,
        deleted: false,
        fk_customer_id: targetCustomer,
        request_status: "Pending",
        request_no: reqNo,
      },
      { transaction }
    );

    const children = await taisys_activation_request_child.bulkCreate(
      validItems.map((x) => ({
        company_id: actor.companyId,
        action_name: "UD",
        Iccid: x.iccid,
        deviceImei: x.deviceImei || "",
        PlanName: x.PlanName || "",
        Sim_Profile: x.Sim_Profile || "",
        IP1: String(x.IP1 || "").trim().toLowerCase(),
        IP2: String(x.IP2 || "").trim().toLowerCase(),
        IP3: String(x.IP3 || "").trim().toLowerCase(),
        IP4: String(x.IP4 || "").trim().toLowerCase(),
        Mob_1: x.Mob_1 || "",
        Mob_2: x.Mob_2 || "",
        Mob_3: x.Mob_3 || "",
        Mob_4: x.Mob_4 || "",
        created_at: now,
        fk_parent_request_id: parent.pk_parent_request_id,
        request_status: "Pending",
        api_res_status: "Pending",
        is_lock: false,
        deleted: false,
        fk_customer_id: x.fk_user_id || targetCustomer,
        created_by: actor.userId,
        created_date: now,
      })),
      { transaction }
    );

    return { parentId: parent.pk_parent_request_id, createdChildren: children.length, request_no: reqNo };
  });

  return { status: 201, message: "Whitelist request submitted", data: out };
};

export const getSimWhiteRequest = async (req = {}, actor) => {
  const page = Math.max(1, Number(req.page) || 1);
  const pageSize = Math.max(1, Math.min(100, Number(req.pageSize) || 20));
  const offset = (page - 1) * pageSize;
  const filters = ["ISNULL(p.deleted, 0) = 0"];
  const replacements = { offset, pageSize };

  if (!actor.isSuperAdmin) {
    filters.push("p.company_id = :companyId");
    replacements.companyId = actor.companyId;
  }
  if (req.fk_customer_id) {
    filters.push("p.fk_customer_id = :custId");
    replacements.custId = req.fk_customer_id;
  }
  if (req.from_date && req.to_date) {
    filters.push("p.request_date >= :fromDate AND p.request_date < DATEADD(DAY, 1, CAST(:toDate AS DATE))");
    replacements.fromDate = req.from_date;
    replacements.toDate = req.to_date;
  }
  if (req.search && String(req.search).trim()) {
    filters.push("(p.request_no LIKE :q OR ISNULL(u.first_name, '') LIKE :q OR ISNULL(up.org_name, '') LIKE :q)");
    replacements.q = `%${String(req.search).trim()}%`;
  }
  const whereSql = filters.join(" AND ");

  const [countRow] = await sequelize.query(
    `SELECT COUNT(*) AS totalCount
     FROM taisys_activation_request_parent p
     LEFT JOIN user_master u ON p.fk_customer_id = u.id
     LEFT JOIN user_profile up ON u.id = up.user_id
     WHERE ${whereSql}`,
    { replacements, type: QueryTypes.SELECT }
  );

  const parents = await sequelize.query(
    `SELECT p.*, up.org_name, u.user_name, r.name AS role_name
     FROM taisys_activation_request_parent p
     LEFT JOIN user_master u ON p.fk_customer_id = u.id
     LEFT JOIN user_profile up ON u.id = up.user_id
     LEFT JOIN role_master r ON u.role_id = r.id
     WHERE ${whereSql}
     ORDER BY p.pk_parent_request_id DESC
     OFFSET :offset ROWS FETCH NEXT :pageSize ROWS ONLY`,
    { replacements, type: QueryTypes.SELECT }
  );

  const pIds = parents.map((p) => p.pk_parent_request_id);
  const children = pIds.length
    ? await taisys_activation_request_child.findAll({
        where: { fk_parent_request_id: { [Op.in]: pIds } },
        raw: true,
      })
    : [];

  const totalCount = Number(countRow?.totalCount || 0);
  return {
    data: parents.map((p) => ({
      ...p,
      children: children.filter((c) => String(c.fk_parent_request_id) === String(p.pk_parent_request_id)),
    })),
    pagination: { totalCount, totalPages: Math.ceil(totalCount / pageSize), currentPage: page, pageSize },
  };
};

export const rejectWhiteRequest = async (parentId, childId, actor) => {
  const child = await taisys_activation_request_child.findOne({
    where: {
      pk_child_request_id: Number(childId),
      fk_parent_request_id: Number(parentId),
      ...(actor.isSuperAdmin ? {} : { company_id: actor.companyId }),
    },
  });
  if (!child) return { status: 404, message: "Whitelist child request not found" };
  if (child.api_req_status) {
    return { status: 400, message: "Cannot reject a request that has been processed by API" };
  }
  const now = new Date();
  await child.update({
    request_status: "Rejected",
    is_lock: true,
    deleted: true,
    deleted_by: actor.userId,
    deleted_date: now,
    updated_by: actor.userId,
    updated_date: now,
  });
  return { status: 200, message: "Whitelist request rejected" };
};

export const getWhiteListCustomerProfile = async (actor) => {
  const allowedIds = await resolveAccessibleUserIds(actor);
  if (!allowedIds?.length) return [];
  const companyFilter = actor.isSuperAdmin ? "" : "AND u.company_id = :companyId";
  return sequelize.query(
    `SELECT u.id AS user_id, u.first_name, up.org_name, u.role_id, r.name AS role_name,
            m.IP1, m.IP2, m.IP3, m.IP4, m.Mob_1, m.Mob_2, m.Mob_3, m.Mob_4, m.last_updated
     FROM user_master u
     INNER JOIN role_master r ON u.role_id = r.id
     LEFT JOIN user_profile up ON u.id = up.user_id
     LEFT JOIN taisys_default_ip_mobile m ON u.id = m.fk_user_id
     WHERE u.status = 1 AND u.is_deleted = 0 ${companyFilter} AND u.id IN (:userIds)`,
    { replacements: { companyId: actor.companyId, userIds: allowedIds }, type: QueryTypes.SELECT }
  );
};

export const updateWhiteListing = async (dto, actor) => {
  const targetUser = dto.user_key_id || actor.userId;
  const user = await userModel.findOne({ where: { id: targetUser, status: true, is_deleted: false }, raw: true });
  if (!user) return { status: 404, message: "User not found" };
  if (!actor.isSuperAdmin && user.company_id !== actor.companyId) return { status: 403, message: "Access denied" };
  if (!dto.Mob_2) return { status: 400, message: "Mob_2 is required" };

  const payload = {
    company_id: user.company_id,
    IP1: dto.IP1 || "device.gpssoftware.in",
    IP2: dto.IP2 || "aisdevice.hawkeyeway.com",
    IP3: dto.IP3 || "Siwi.in",
    IP4: dto.IP4 || "tracking.livepin.in",
    Mob_1: dto.Mob_1 || "9266753852",
    Mob_2: String(dto.Mob_2).trim(),
    Mob_3: dto.Mob_3 ? String(dto.Mob_3).trim() : null,
    Mob_4: dto.Mob_4 ? String(dto.Mob_4).trim() : null,
    last_updated: new Date(),
    fk_user_id: user.id,
  };
  const existing = await taisys_default_ip_mobile.findOne({ where: { fk_user_id: user.id } });
  if (existing) {
    await existing.update(payload);
    return { status: 200, message: "Whitelist updated", data: existing };
  }
  const created = await taisys_default_ip_mobile.create(payload);
  return { status: 201, message: "Whitelist created", data: created };
};

export const getSimWhiteRequestParent = async (req = {}, actor) => {
  const page = Math.max(1, Number(req.page) || 1);
  const pageSize = Math.max(1, Math.min(100, Number(req.pageSize) || 20));
  const offset = (page - 1) * pageSize;
  const filters = ["ISNULL(p.deleted, 0) = 0"];
  const replacements = { offset, pageSize };

  if (!actor.isSuperAdmin) {
    filters.push("p.company_id = :companyId");
    replacements.companyId = actor.companyId;
  }
  if (!actor.isAdmin) {
    filters.push("p.created_by = :userId");
    replacements.userId = actor.userId;
  }
  if (req.fk_customer_id) {
    filters.push("p.fk_customer_id = :custId");
    replacements.custId = req.fk_customer_id;
  }
  if (req.request_status) {
    filters.push("p.request_status = :reqStatus");
    replacements.reqStatus = req.request_status;
  }
  if (req.from_date && req.to_date) {
    filters.push("p.request_date >= :fromDate AND p.request_date < DATEADD(DAY, 1, CAST(:toDate AS DATE))");
    replacements.fromDate = req.from_date;
    replacements.toDate = req.to_date;
  }
  if (req.search && String(req.search).trim()) {
    filters.push("(p.request_no LIKE :q OR ISNULL(c.first_name, '') LIKE :q OR ISNULL(o.first_name, '') LIKE :q)");
    replacements.q = `%${String(req.search).trim()}%`;
  }
  const whereSql = filters.join(" AND ");

  const [countRow] = await sequelize.query(
    `SELECT COUNT(*) AS TotalCount
     FROM taisys_activation_request_parent p
     LEFT JOIN user_master o ON p.created_by = o.id
     LEFT JOIN user_master c ON p.fk_customer_id = c.id
     WHERE ${whereSql}`,
    { replacements, type: QueryTypes.SELECT }
  );

  const rows = await sequelize.query(
    `SELECT p.*, o.first_name AS operator_name, c.first_name AS customer_name, up.org_name, r.name AS RoleName
     FROM taisys_activation_request_parent p
     LEFT JOIN user_master o ON p.created_by = o.id
     LEFT JOIN user_master c ON p.fk_customer_id = c.id
     LEFT JOIN user_profile up ON c.id = up.user_id
     LEFT JOIN role_master r ON c.role_id = r.id
     WHERE ${whereSql}
     ORDER BY p.pk_parent_request_id DESC
     OFFSET :offset ROWS FETCH NEXT :pageSize ROWS ONLY`,
    { replacements, type: QueryTypes.SELECT }
  );

  return { Data: rows, TotalCount: countRow?.TotalCount || 0, PageNumber: page, PageSize: pageSize };
};

export const getSimWhiteRequestChild = async (req = {}, actor, v2 = false) => {
  const page = Math.max(1, Number(req.page) || 1);
  const pageSize = Math.max(1, Math.min(100, Number(req.pageSize) || 20));
  const offset = (page - 1) * pageSize;
  const filters = ["ISNULL(a.deleted, 0) = 0"];
  const replacements = { offset, pageSize };

  if (!actor.isSuperAdmin) {
    filters.push("a.company_id = :companyId");
    replacements.companyId = actor.companyId;
  }
  if (!v2 || !actor.isAdmin) {
    filters.push("a.created_by = :userId");
    replacements.userId = actor.userId;
  }
  if (req.fk_customer_id) {
    filters.push("a.fk_customer_id = :custId");
    replacements.custId = req.fk_customer_id;
  }
  if (req.request_status) {
    filters.push("a.request_status = :reqStatus");
    replacements.reqStatus = req.request_status;
  }
  if (req.from_date && req.to_date) {
    filters.push("a.created_at >= :fromDate AND a.created_at < DATEADD(DAY, 1, CAST(:toDate AS DATE))");
    replacements.fromDate = req.from_date;
    replacements.toDate = req.to_date;
  }
  if (req.search && String(req.search).trim()) {
    filters.push("(b.request_no LIKE :q OR a.Iccid LIKE :q OR a.deviceImei LIKE :q OR ISNULL(u.first_name, '') LIKE :q)");
    replacements.q = `%${String(req.search).trim()}%`;
  }
  const whereSql = filters.join(" AND ");

  const [countRow] = await sequelize.query(
    `SELECT COUNT(*) AS TotalCount
     FROM taisys_activation_request_child a
     LEFT JOIN taisys_activation_request_parent b ON a.fk_parent_request_id = b.pk_parent_request_id
     LEFT JOIN user_master u ON b.fk_customer_id = u.id
     WHERE ${whereSql}`,
    { replacements, type: QueryTypes.SELECT }
  );

  const rows = await sequelize.query(
    `SELECT a.*, b.request_no, b.request_status AS parent_request_status,
            u.first_name AS customer_name, up.org_name, r.name AS RoleName, sb.first_name AS created_by_name
     FROM taisys_activation_request_child a
     LEFT JOIN taisys_activation_request_parent b ON a.fk_parent_request_id = b.pk_parent_request_id
     LEFT JOIN user_master u ON b.fk_customer_id = u.id
     LEFT JOIN user_profile up ON u.id = up.user_id
     LEFT JOIN role_master r ON u.role_id = r.id
     LEFT JOIN user_master sb ON a.created_by = sb.id
     WHERE ${whereSql}
     ORDER BY a.pk_child_request_id DESC
     OFFSET :offset ROWS FETCH NEXT :pageSize ROWS ONLY`,
    { replacements, type: QueryTypes.SELECT }
  );

  return { Data: rows, TotalCount: countRow?.TotalCount || 0, PageNumber: page, PageSize: pageSize };
};
