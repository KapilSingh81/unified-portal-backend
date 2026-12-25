import { QueryTypes } from "sequelize";
import { sequelize } from "../../config/db.config.js";

export const userWiseCollection = async ({ from_date, to_date }, actor) => {
  const companyFilter = actor.isSuperAdmin ? "" : "AND u.company_id = :companyId";
  return sequelize.query(
    `SELECT u.id AS user_id, u.user_name, u.first_name, up.org_name,
            ISNULL(SUM(CASE WHEN UPPER(cp.payment_mode) = 'CASH' THEN cp.payment_amount ELSE 0 END), 0) AS cash,
            ISNULL(SUM(CASE WHEN UPPER(cp.payment_mode) = 'ONLINE' THEN cp.payment_amount ELSE 0 END), 0) AS online
     FROM user_master u
     LEFT JOIN user_profile up ON u.id = up.user_id
     LEFT JOIN customer_payment cp
       ON cp.created_by = u.id
      AND cp.is_deleted = 0
      AND cp.created_date >= :fromDate
      AND cp.created_date < DATEADD(DAY, 1, CAST(:toDate AS DATE))
     WHERE u.is_deleted = 0 ${companyFilter}
     GROUP BY u.id, u.user_name, u.first_name, up.org_name`,
    { replacements: { fromDate: from_date, toDate: to_date, companyId: actor.companyId }, type: QueryTypes.SELECT }
  );
};

export const paymentHistoryByRequestId = async ({ refrence_no }, actor) => {
  const companyFilter = actor.isSuperAdmin ? "" : "AND company_id = :companyId";
  const rows = await sequelize.query(
    `SELECT * FROM customer_payment_history WHERE refrence_no = :refNo ${companyFilter} ORDER BY request_id DESC`,
    { replacements: { refNo: refrence_no, companyId: actor.companyId }, type: QueryTypes.SELECT }
  );
  const cash = rows.filter((r) => Number(r.payment_mode_id) === 1001).reduce((s, r) => s + Number(r.payment_amount || 0), 0);
  const online = rows.filter((r) => Number(r.payment_mode_id) === 1002).reduce((s, r) => s + Number(r.payment_amount || 0), 0);
  return { cash, online, data: rows };
};

export const activationReport = async (req, actor, v2 = false) => {
  const targetUserId = req.user_id || actor.userId;
  const page = Math.max(1, Number(req.page_no) || 1);
  const pageSize = Math.max(1, Math.min(200, Number(req.page_size) || 25));
  const offset = (page - 1) * pageSize;

  const filters = ["1=1"];
  const replacements = { userId: targetUserId, companyId: actor.companyId, offset, pageSize };

  if (!actor.isSuperAdmin) {
    filters.push("a.company_id = :companyId");
  }
  if (v2) {
    filters.push("a.created_by = :userId");
  } else if (!actor.isAdmin || req.user_id) {
    filters.push("b.fk_user_id = :userId");
  }
  if (req.from_date && req.to_date) {
    filters.push("a.created_at >= :fromDate AND a.created_at < DATEADD(DAY, 1, CAST(:toDate AS DATE))");
    replacements.fromDate = req.from_date;
    replacements.toDate = req.to_date;
  }
  if (req.customer_id) {
    filters.push("(vdm.user_id = :custId OR vdm.assigned_by_user_id = :custId)");
    replacements.custId = req.customer_id;
  }
  if (req.report_filter && String(req.report_filter).toUpperCase() !== "ALL") {
    filters.push("a.int_request_status = :repFilter");
    replacements.repFilter = req.report_filter;
  }
  if (req.search_text && String(req.search_text).trim()) {
    filters.push("(a.Iccid LIKE :q OR a.deviceImei LIKE :q OR ISNULL(b.request_no, '') LIKE :q)");
    replacements.q = `%${String(req.search_text).trim()}%`;
  }
  const whereSql = filters.join(" AND ");

  const [counts] = await sequelize.query(
    `SELECT COUNT(*) AS [ALL],
            SUM(CASE WHEN a.int_request_status = 'APPROVED' THEN 1 ELSE 0 END) AS APPROVED,
            SUM(CASE WHEN a.int_request_status = 'PENDING' THEN 1 ELSE 0 END) AS PENDING,
            SUM(CASE WHEN a.int_request_status = 'REJECTED' THEN 1 ELSE 0 END) AS REJECTED
     FROM esim_customer_request_upload a
     LEFT JOIN sim_activation_master b ON a.request_id = b.request_id
     LEFT JOIN portal_device_master vdm ON a.Iccid = vdm.iccid
     WHERE ${whereSql}`,
    { replacements, type: QueryTypes.SELECT }
  );

  const rows = await sequelize.query(
    `SELECT a.*, b.request_no, b.request_date, c.category_name, sc.sub_category_name,
            comp.name AS CompanyName,
            CONCAT(um.first_name, ' ', ISNULL(um.last_name, '')) AS OwnerName, up.org_name AS OwnerOrg
     FROM esim_customer_request_upload a
     LEFT JOIN sim_activation_master b ON a.request_id = b.request_id
     LEFT JOIN portal_device_master vdm ON a.Iccid = vdm.iccid
     LEFT JOIN master_plan_category c ON a.plan_cat_id = c.pk_category_id
     LEFT JOIN maste_plan_sub_category sc ON a.plan_sub_cat_id = sc.pk_sub_category_id
     LEFT JOIN company_master comp ON vdm.company_id = comp.id
     LEFT JOIN user_master um ON vdm.user_id = um.id
     LEFT JOIN user_profile up ON um.id = up.user_id
     WHERE ${whereSql}
     ORDER BY a.upload_id DESC
     OFFSET :offset ROWS FETCH NEXT :pageSize ROWS ONLY`,
    { replacements, type: QueryTypes.SELECT }
  );

  return {
    counts: {
      ALL: Number(counts?.ALL || 0),
      APPROVED: Number(counts?.APPROVED || 0),
      PENDING: Number(counts?.PENDING || 0),
      REJECTED: Number(counts?.REJECTED || 0),
    },
    Data: rows,
    TotalCount: Number(counts?.ALL || 0),
    PageNumber: page,
    PageSize: pageSize,
  };
};

export const activationNotificationReport = async (req, actor) => {
  const targetUserId = req.user_id || actor.userId;
  const type = String(req.report_type || "").toUpperCase();
  if (!["A", "W"].includes(type)) return { status: 400, message: "Invalid Report Type !" };

  const companyFilter = actor.isSuperAdmin ? "" : "AND a.company_id = :companyId";
  if (type === "A") {
    const rows = await sequelize.query(
      `SELECT a.*, u.Iccid, u.deviceImei, c.category_name, sc.sub_category_name,
              um.first_name, up.org_name, COALESCE(NULLIF(r.rolename, ''), r.name) AS RoleName
       FROM sim_activation_master a
       LEFT JOIN esim_customer_request_upload u ON a.request_id = u.request_id
       LEFT JOIN master_plan_category c ON a.plan_cat_id = c.pk_category_id
       LEFT JOIN maste_plan_sub_category sc ON a.plan_sub_cat_id = sc.pk_sub_category_id
       LEFT JOIN user_master um ON a.fk_user_id = um.id
       LEFT JOIN user_profile up ON um.id = up.user_id
       LEFT JOIN role_master r ON um.role_id = r.id
       WHERE CAST(a.request_date AS DATE) = CAST(GETDATE() AS DATE) ${companyFilter}
         ${!actor.isAdmin || req.user_id ? "AND a.fk_user_id = :userId" : ""}
         ${req.report_filter ? "AND a.int_request_status = :repFilter" : ""}
       ORDER BY a.request_date DESC`,
      { replacements: { userId: targetUserId, companyId: actor.companyId, repFilter: req.report_filter || "" }, type: QueryTypes.SELECT }
    );
    return { status: 200, message: "Activation notification report fetched", data: rows };
  }

  const rows = await sequelize.query(
    `SELECT a.*, um.first_name, up.org_name, COALESCE(NULLIF(r.rolename, ''), r.name) AS RoleName, comp.name AS CompanyName
     FROM taisys_activation_request_child a
     LEFT JOIN user_master um ON a.fk_customer_id = um.id
     LEFT JOIN user_profile up ON um.id = up.user_id
     LEFT JOIN role_master r ON um.role_id = r.id
     LEFT JOIN company_master comp ON a.company_id = comp.id
     WHERE 1=1 ${companyFilter}
       ${!actor.isAdmin || req.user_id ? "AND a.created_by = :userId" : ""}
       ${req.report_filter ? "AND a.request_status = :repFilter" : ""}
     ORDER BY a.pk_child_request_id DESC`,
    { replacements: { userId: targetUserId, companyId: actor.companyId, repFilter: req.report_filter || "" }, type: QueryTypes.SELECT }
  );
  return { status: 200, message: "Whitelist notification report fetched", data: rows };
};

export const getBulkImeiDetails = async ({ imeis }, actor) => {
  const list = Array.isArray(imeis) ? imeis.map((x) => String(x || "").trim()) : [];
  if (!list.length) return { status: 400, message: "imeis list is required" };

  const seen = new Set();
  const validQueryImeis = [];
  const prelim = [];
  let hasError = false;

  for (const imei of list) {
    if (!imei || imei.length !== 15 || !/^\d{15}$/.test(imei)) {
      hasError = true;
      prelim.push({ IMEI: imei, Status: false, Remarks: "Invalid IMEI format (must be 15 digits)" });
    } else if (seen.has(imei)) {
      hasError = true;
      prelim.push({ IMEI: imei, Status: false, Remarks: "Duplicate IMEI in request" });
    } else {
      seen.add(imei);
      validQueryImeis.push(imei);
      prelim.push({ IMEI: imei, Status: true, Remarks: "OK" });
    }
  }

  const companyFilter = actor.isSuperAdmin ? "" : "AND d.company_id = :companyId";
  const found = validQueryImeis.length
    ? await sequelize.query(
        `SELECT d.*, u.device_sno, u.activation_string
         FROM portal_device_master d
         INNER JOIN device_upload_master u ON d.device_id = u.fk_device_id
         WHERE d.imei IN (:imeis) ${companyFilter}`,
        { replacements: { imeis: validQueryImeis, companyId: actor.companyId }, type: QueryTypes.SELECT }
      )
    : [];
  const foundMap = new Map(found.map((f) => [f.imei, f]));

  const out = prelim.map((p) => {
    if (!p.Status) return p;
    const match = foundMap.get(p.IMEI);
    if (!match) {
      hasError = true;
      return { ...p, Status: false, Remarks: "IMEI not found." };
    }
    return { ...p, ...match };
  });

  return {
    status: hasError ? 400 : 200,
    message: hasError ? "Bulk IMEI lookup completed with errors" : "Bulk IMEI lookup successful",
    data: out,
  };
};

export const getDeviceDataReportByImeis = async (imeis, actor) => {
  const unique = [...new Set((imeis || []).map((x) => String(x || "").trim()).filter(Boolean))];
  if (!unique.length) return { status: 400, message: "IMEIs list is required" };

  const companyFilter = actor.isSuperAdmin ? "" : "AND d.company_id = :companyId";
  const found = await sequelize.query(
    `SELECT d.device_id, d.uid, d.imei, d.iccid, u.device_sno,
            CONCAT('ACT1|', u.activation_string) AS ActivationString
     FROM portal_device_master d
     INNER JOIN device_upload_master u ON d.device_id = u.fk_device_id
     WHERE d.imei IN (:imeis) ${companyFilter}`,
    { replacements: { imeis: unique, companyId: actor.companyId }, type: QueryTypes.SELECT }
  );
  const foundSet = new Set(found.map((f) => f.imei));
  const notFoundImeis = unique.filter((x) => !foundSet.has(x));

  return { status: 200, message: "Device data report generated", data: { Found: found, NotFoundImeis: notFoundImeis } };
};
