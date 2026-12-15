import { QueryTypes } from "sequelize";
import { sequelize } from "../../config/db.config.js";
import {
  userModel,
  complaint_master,
  user_complaint,
  user_complaint_log,
  master_refrence_type,
  master_complaint_priority,
} from "../../models/index.js";

export const newComplaintRequest = async (dto, actor) => {
  const clientId = dto.fk_client_id || actor.userId;
  const [cat, refType, priority, client] = await Promise.all([
    complaint_master.findByPk(Number(dto.fk_complaint_category_id)),
    master_refrence_type.findByPk(Number(dto.fk_ref_id)),
    master_complaint_priority.findByPk(Number(dto.fk_complaint_priority)),
    userModel.findOne({ where: { id: clientId, is_deleted: false }, raw: true }),
  ]);
  if (!cat || !refType || !priority || !client) {
    return { status: 400, message: "Invalid complaint category, reference type, priority, or user" };
  }

  const now = new Date();
  const created = await sequelize.transaction(async (transaction) => {
    const comp = await user_complaint.create(
      {
        company_id: client.company_id,
        fk_complaint_category_id: Number(dto.fk_complaint_category_id),
        fk_ref_id: Number(dto.fk_ref_id),
        ref_value: dto.ref_value || "",
        complaint_description: dto.complaint_description || "",
        fk_complaint_status_id: 1,
        complaint_datetime: now,
        complaint_by: actor.userId,
        last_updated_by: actor.userId,
        last_updated_date: now,
        is_closed: 0,
        fk_client_id: clientId,
        fk_parent_id: client.parentId || null,
        fk_assign_user_id: null,
        fk_complaint_priority: Number(dto.fk_complaint_priority),
      },
      { transaction }
    );
    await user_complaint_log.create(
      {
        fk_complaint_id: comp.pk_complaint_id,
        action_description: dto.complaint_description || "Complaint Created",
        fk_complaint_status_id: 1,
        log_for: 0,
        log_by: actor.userId,
        log_datetime: now,
      },
      { transaction }
    );
    return comp;
  });
  return { status: 201, message: "Complaint created successfully", data: created };
};

export const assignComplaint = async ({ pk_complaint_id, fk_assign_user_id, action_description }, actor) => {
  const comp = await user_complaint.findOne({
    where: { pk_complaint_id: Number(pk_complaint_id), ...(actor.isSuperAdmin ? {} : { company_id: actor.companyId }) },
  });
  if (!comp) return { status: 404, message: "Complaint not found" };
  const now = new Date();
  await sequelize.transaction(async (transaction) => {
    await comp.update(
      {
        fk_assign_user_id,
        assign_datetime: now,
        last_updated_by: actor.userId,
        last_updated_date: now,
      },
      { transaction }
    );
    await user_complaint_log.create(
      {
        fk_complaint_id: comp.pk_complaint_id,
        action_description: action_description || `Assigned to user ${fk_assign_user_id}`,
        fk_complaint_status_id: comp.fk_complaint_status_id,
        log_for: 0,
        log_by: actor.userId,
        log_datetime: now,
      },
      { transaction }
    );
  });
  return { status: 200, message: "Complaint assigned", data: comp };
};

export const complaintResponse = async ({ pk_complaint_id, action_description, is_closed = 0, fk_complaint_status_id }, actor, logFor = 1) => {
  const comp = await user_complaint.findOne({
    where: { pk_complaint_id: Number(pk_complaint_id), ...(actor.isSuperAdmin ? {} : { company_id: actor.companyId }) },
  });
  if (!comp) return { status: 404, message: "Complaint not found" };
  const now = new Date();
  const nextStatus = fk_complaint_status_id ? Number(fk_complaint_status_id) : comp.fk_complaint_status_id;

  await sequelize.transaction(async (transaction) => {
    await comp.update(
      {
        is_closed: Number(is_closed),
        is_closed_datetime: Number(is_closed) === 1 ? now : comp.is_closed_datetime,
        fk_complaint_status_id: nextStatus,
        last_updated_by: actor.userId,
        last_updated_date: now,
      },
      { transaction }
    );
    await user_complaint_log.create(
      {
        fk_complaint_id: comp.pk_complaint_id,
        action_description: action_description || "",
        fk_complaint_status_id: nextStatus,
        log_for: logFor,
        log_by: actor.userId,
        log_datetime: now,
      },
      { transaction }
    );
  });
  return { status: 200, message: "Complaint response recorded", data: comp };
};

export const getSupportTeamList = async (actor) => {
  const rows = await sequelize.query(
    `SELECT u.id AS user_id, CONCAT(u.first_name, ' ', ISNULL(u.last_name, '')) AS user_name
     FROM user_master u
     LEFT JOIN user_profile up ON u.id = up.user_id
     WHERE u.company_id = :companyId AND u.is_deleted = 0 AND ISNULL(up.is_support_member, 0) = 1`,
    { replacements: { companyId: actor.companyId }, type: QueryTypes.SELECT }
  );
  return rows;
};

const fetchComplaintLogsMap = async (complaintIds) => {
  if (!complaintIds.length) return new Map();
  const logs = await sequelize.query(
    `SELECT l.*, CONCAT(u.first_name, ' ', ISNULL(u.last_name, '')) AS log_by_name
     FROM user_complaint_log l
     LEFT JOIN user_master u ON l.log_by = u.id
     WHERE l.fk_complaint_id IN (:ids)
     ORDER BY l.log_datetime ASC`,
    { replacements: { ids: complaintIds }, type: QueryTypes.SELECT }
  );
  const map = new Map();
  for (const l of logs) {
    const key = String(l.fk_complaint_id);
    if (!map.has(key)) map.set(key, []);
    map.get(key).push(l);
  }
  return map;
};

export const getComplaintDashboard = async ({ request_by, status_id = 0 }, actor, mode = "v1") => {
  const reqBy = request_by || actor.userId;
  const companyFilter = actor.isSuperAdmin ? "" : "AND uc.company_id = :companyId";
  const isAssignedMode = mode === "user_v1" || mode === "user_v2";
  const ownerFilter = isAssignedMode
    ? "uc.fk_assign_user_id = :reqBy"
    : actor.isAdmin
    ? "uc.company_id = :companyId"
    : "(uc.fk_parent_id = :reqBy OR uc.fk_client_id = :reqBy OR uc.complaint_by = :reqBy)";

  if (mode === "v2" || mode === "user_v2") {
    const statusFilter = Number(status_id) === 0 ? 1 : Number(status_id);
    const [counts] = await sequelize.query(
      `SELECT SUM(CASE WHEN fk_complaint_status_id = 1 THEN 1 ELSE 0 END) AS Pending,
              SUM(CASE WHEN fk_complaint_status_id = 2 THEN 1 ELSE 0 END) AS Processing,
              SUM(CASE WHEN fk_complaint_status_id = 3 THEN 1 ELSE 0 END) AS Dispatched,
              SUM(CASE WHEN fk_complaint_status_id = 4 THEN 1 ELSE 0 END) AS Rejected
       FROM user_complaint uc WHERE ${ownerFilter} ${companyFilter}`,
      { replacements: { reqBy, companyId: actor.companyId }, type: QueryTypes.SELECT }
    );

    const rows = await sequelize.query(
      `SELECT uc.*, cm.complaint_name, rt.ref_type_name, rs.request_status_name,
              cp.priority_name, ec.first_name AS client_name, up.org_name AS client_org,
              ep.first_name AS parent_name, ea.first_name AS assign_user_name
       FROM user_complaint uc
       LEFT JOIN complaint_master cm ON uc.fk_complaint_category_id = cm.pk_complaint_id
       LEFT JOIN master_refrence_type rt ON uc.fk_ref_id = rt.pk_reftye_id
       LEFT JOIN request_status rs ON uc.fk_complaint_status_id = rs.request_status_id
       LEFT JOIN master_complaint_priority cp ON uc.fk_complaint_priority = cp.pk_priority_id
       LEFT JOIN user_master ec ON uc.fk_client_id = ec.id
       LEFT JOIN user_profile up ON ec.id = up.user_id
       LEFT JOIN user_master ep ON uc.fk_parent_id = ep.id
       LEFT JOIN user_master ea ON uc.fk_assign_user_id = ea.id
       WHERE ${ownerFilter} ${companyFilter} AND uc.fk_complaint_status_id = :statusFilter
       ORDER BY uc.pk_complaint_id DESC`,
      { replacements: { reqBy, companyId: actor.companyId, statusFilter }, type: QueryTypes.SELECT }
    );
    const logMap = await fetchComplaintLogsMap(rows.map((r) => r.pk_complaint_id));
    return {
      Pending: Number(counts?.Pending || 0),
      Processing: Number(counts?.Processing || 0),
      Dispatched: Number(counts?.Dispatched || 0),
      Rejected: Number(counts?.Rejected || 0),
      ComplaintList: rows.map((r) => ({ ...r, logs: logMap.get(String(r.pk_complaint_id)) || [] })),
    };
  }

  const isUserAssigned = mode === "user_v1";
  const [counts] = await sequelize.query(
    `SELECT SUM(CASE WHEN is_closed = 0 THEN 1 ELSE 0 END) AS [Open],
            SUM(CASE WHEN is_closed = 1 THEN 1 ELSE 0 END) AS [Close]
     FROM user_complaint uc WHERE ${ownerFilter} ${companyFilter}`,
    { replacements: { reqBy, companyId: actor.companyId }, type: QueryTypes.SELECT }
  );

  const extraWhere = isUserAssigned
    ? "AND uc.fk_complaint_status_id = :statusFilter"
    : "AND uc.is_closed = :statusFilter";
  const statusFilter = isUserAssigned && Number(status_id) === 0 ? 1 : Number(status_id);

  const rows = await sequelize.query(
    `SELECT uc.*, cm.complaint_name, rt.ref_type_name, rs.request_status_name,
            cp.priority_name, ec.first_name AS client_name, ea.first_name AS assign_user_name
     FROM user_complaint uc
     LEFT JOIN complaint_master cm ON uc.fk_complaint_category_id = cm.pk_complaint_id
     LEFT JOIN master_refrence_type rt ON uc.fk_ref_id = rt.pk_reftye_id
     LEFT JOIN request_status rs ON uc.fk_complaint_status_id = rs.request_status_id
     LEFT JOIN master_complaint_priority cp ON uc.fk_complaint_priority = cp.pk_priority_id
     LEFT JOIN user_master ec ON uc.fk_client_id = ec.id
     LEFT JOIN user_master ea ON uc.fk_assign_user_id = ea.id
     WHERE ${ownerFilter} ${companyFilter} ${extraWhere}
     ORDER BY uc.pk_complaint_id DESC`,
    { replacements: { reqBy, companyId: actor.companyId, statusFilter }, type: QueryTypes.SELECT }
  );
  const logMap = await fetchComplaintLogsMap(rows.map((r) => r.pk_complaint_id));
  return {
    Open: Number(counts?.Open || 0),
    Close: Number(counts?.Close || 0),
    ComplaintList: rows.map((r) => ({ ...r, logs: logMap.get(String(r.pk_complaint_id)) || [] })),
  };
};
