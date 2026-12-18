import { QueryTypes } from "sequelize";
import { sequelize } from "../../config/db.config.js";
import { sim_master, sim_activation_master } from "../../models/index.js";
import { resolveAccessibleUserIds } from "../../middleware/portalAuth.js";
import { updateSimDetailsByIccid } from "../../utils/taisysClient.js";
import { generateSimRequestLocal, getTaisysSimStatus, rejectTaisysSimRequest } from "./simRequestService.js";

/**
 * SIM status dashboard (activation / renewal).
 *
 * Each device SIM falls into one bucket, from its card status and days left (valid_till_date):
 *   1 inactive     INACTIVE                                → OP   (activate)
 *   4 expiredSoon  SUSPENDED, or ACTIVE within ±30 days    → RN   (renew)
 *   5 live         ACTIVE, more than 30 days left          → OPTP (top-up)
 *   6 expired      TERMINATED/EXPIRED, or ACTIVE > 30 days past expiry → RAC (re-activate)
 *   7 liveOther    anything else (unknown status, ACTIVE without a validity date)
 *   8 all
 * The rules match validateTaisysActivationRequest, so the action offered is the one Taisys accepts.
 */
export const BUCKETS = { inactive: 1, expiredSoon: 4, live: 5, expired: 6, liveOther: 7, allcount: 8 };
const BUCKET_ACTION = { 1: "OP", 4: "RN", 5: "OPTP", 6: "RAC" };
const BLOCKED_TICKET_STATUSES = ["PENDING", "PARTIALLY COMPLETED", "IN_PROGRESS", "HOLD"];

const BUCKET_SQL = `CASE
    WHEN status_u = 'INACTIVE' THEN 1
    WHEN status_u = 'SUSPENDED' OR (status_u = 'ACTIVE' AND in_days IS NOT NULL AND ABS(in_days) <= 30) THEN 4
    WHEN status_u = 'ACTIVE' AND in_days > 30 THEN 5
    WHEN status_u IN ('TERMINATED', 'EXPIRED', 'DEACTIVATED') OR (status_u = 'ACTIVE' AND in_days < -30) THEN 6
    ELSE 7
  END`;

/** Same bucket rule in JS, for a single SIM. */
const bucketOf = (cardStatus, validTill) => {
  const status = String(cardStatus ?? "").trim().toUpperCase();
  let days = null;
  if (validTill) {
    const today = new Date();
    today.setHours(0, 0, 0, 0);
    const till = new Date(validTill);
    till.setHours(0, 0, 0, 0);
    days = Math.round((till - today) / 86400000) + 1;
  }
  if (status === "INACTIVE") return 1;
  if (status === "SUSPENDED" || (status === "ACTIVE" && days !== null && Math.abs(days) <= 30)) return 4;
  if (status === "ACTIVE" && days > 30) return 5;
  if (["TERMINATED", "EXPIRED", "DEACTIVATED"].includes(status) || (status === "ACTIVE" && days !== null && days < -30)) return 6;
  return 7;
};

/** Company + user-hierarchy scope for portal_device_master `d`. */
const scopeFilters = async (actor) => {
  const filters = ["d.is_deleted = 0"];
  const replacements = {};
  if (!actor.isSuperAdmin) {
    filters.push("d.company_id = :companyId");
    replacements.companyId = actor.companyId;
  }
  if (!actor.isAdmin) {
    const ids = await resolveAccessibleUserIds(actor);
    if (!ids?.length) return null;
    filters.push("d.user_id IN (:userIds)");
    replacements.userIds = ids;
  }
  return { filters, replacements };
};

/** CTE `b`: one row per device SIM with its bucket. */
const bucketCte = (whereSql) => `
  WITH base AS (
    SELECT d.device_id, d.uid, d.imei, d.iccid, d.user_id, d.company_id, d.fk_backend_id,
           d.fk_device_make_id, d.fk_device_model_id,
           s.card_state, s.card_status, s.ticket_id, s.ticket_action, s.ticket_status, s.ticket_validity,
           s.activated_date, s.valid_till_date, s.first_tsp, s.second_tsp, s.first_sim, s.second_sim,
           s.sim_plan, s.last_updated_date,
           COALESCE(s.fk_integrator_code, d.fk_sim_type_id) AS sim_type_id,
           DATEDIFF(DAY, CAST(GETDATE() AS DATE), CAST(s.valid_till_date AS DATE)) + 1 AS in_days,
           UPPER(LTRIM(RTRIM(ISNULL(s.card_status, '')))) AS status_u
    FROM portal_device_master d
    INNER JOIN sim_master s ON d.device_id = s.fk_product_id
    WHERE ${whereSql}
  ),
  b AS (SELECT base.*, ${BUCKET_SQL} AS bucket FROM base)`;

export const getDashboardCount = async (simTypeId, actor) => {
  const scope = await scopeFilters(actor);
  const empty = Object.fromEntries(Object.keys(BUCKETS).map((k) => [k, 0]));
  if (!scope) return empty;
  const { filters, replacements } = scope;
  filters.push("COALESCE(s.fk_integrator_code, d.fk_sim_type_id) = :simTypeId");
  replacements.simTypeId = Number(simTypeId);

  const [row] = await sequelize.query(
    `${bucketCte(filters.join(" AND "))}
     SELECT
       SUM(CASE WHEN bucket = 1 THEN 1 ELSE 0 END) AS inactive,
       SUM(CASE WHEN bucket = 4 THEN 1 ELSE 0 END) AS expiredSoon,
       SUM(CASE WHEN bucket = 5 THEN 1 ELSE 0 END) AS live,
       SUM(CASE WHEN bucket = 6 THEN 1 ELSE 0 END) AS expired,
       SUM(CASE WHEN bucket = 7 THEN 1 ELSE 0 END) AS liveOther,
       COUNT(*) AS allcount
     FROM b`,
    { replacements, type: QueryTypes.SELECT }
  );
  return Object.fromEntries(Object.keys(BUCKETS).map((k) => [k, Number(row?.[k] || 0)]));
};

export const getSimList = async (dto = {}, actor, { exportAll = false } = {}) => {
  const page = Math.max(1, Number(dto.pageNumber) || 1);
  const limit = Math.max(1, Math.min(500, Number(dto.pageSize) || 25));
  const scope = await scopeFilters(actor);
  if (!scope) return { totalCount: 0, pageNumber: page, pageSize: limit, records: [] };
  const { filters, replacements } = scope;
  filters.push("COALESCE(s.fk_integrator_code, d.fk_sim_type_id) = :simTypeId");
  replacements.simTypeId = Number(dto.sim_type_id);

  const outer = [];
  const bucket = Number(dto.simStatusType);
  if (bucket && bucket !== BUCKETS.allcount) {
    outer.push("b.bucket = :bucket");
    replacements.bucket = bucket;
  }
  const search = String(dto.searchTerm || "").trim();
  if (search) {
    outer.push(`(b.imei LIKE :q OR b.iccid LIKE :q OR b.uid LIKE :q OR b.ticket_id LIKE :q
                OR um.first_name LIKE :q OR um.last_name LIKE :q OR um.user_name LIKE :q)`);
    replacements.q = `%${search}%`;
  }
  const outerWhere = outer.length ? `WHERE ${outer.join(" AND ")}` : "";
  const from = `FROM b LEFT JOIN user_master um ON b.user_id = um.id`;

  const [countRow] = await sequelize.query(
    `${bucketCte(filters.join(" AND "))} SELECT COUNT(*) AS totalCount ${from} ${outerWhere}`,
    { replacements, type: QueryTypes.SELECT }
  );

  replacements.offset = (page - 1) * limit;
  replacements.limit = limit;
  const records = await sequelize.query(
    `${bucketCte(filters.join(" AND "))}
     SELECT b.device_id, b.uid, b.imei, b.iccid, b.card_state, b.card_status, b.ticket_id, b.ticket_action,
            b.ticket_status, b.ticket_validity, b.activated_date, b.valid_till_date, b.in_days, b.first_tsp,
            b.second_tsp, b.first_sim, b.second_sim, b.sim_plan, b.last_updated_date, b.bucket,
            CASE b.bucket WHEN 1 THEN 'OP' WHEN 4 THEN 'RN' WHEN 5 THEN 'OPTP' WHEN 6 THEN 'RAC' END AS request_action,
            pc.pk_category_id AS plan_category_id, pc.category_name AS plan_category_name,
            LTRIM(CONCAT(um.first_name, ' ', ISNULL(um.last_name, ''))) AS customer_name,
            bk.BackendName AS backendName, si.integrator_name, mk.device_make_name AS device_make,
            mm.device_model_name AS device_model
     ${from}
     LEFT JOIN Backend_Master bk ON b.fk_backend_id = bk.BackendId
     LEFT JOIN sim_integrator_master si ON b.sim_type_id = si.integrator_code
     LEFT JOIN master_device_make mk ON b.fk_device_make_id = mk.pk_device_make_id
     LEFT JOIN master_device_make_model mm ON b.fk_device_model_id = mm.pk_device_model_id
     OUTER APPLY (
       SELECT TOP 1 c.pk_category_id, c.category_name FROM master_plan_category c
       WHERE c.is_deleted = 0 AND c.is_active = 1
         AND c.action_name = CASE b.bucket WHEN 1 THEN 'OP' WHEN 4 THEN 'RN' WHEN 5 THEN 'OPTP' WHEN 6 THEN 'RAC' END
       ORDER BY c.pk_category_id
     ) pc
     ${outerWhere}
     ORDER BY CASE WHEN b.valid_till_date IS NULL THEN 1 ELSE 0 END, b.valid_till_date ASC, b.device_id DESC
     ${exportAll ? "" : "OFFSET :offset ROWS FETCH NEXT :limit ROWS ONLY"}`,
    { replacements, type: QueryTypes.SELECT }
  );

  return { totalCount: Number(countRow?.totalCount || 0), pageNumber: page, pageSize: limit, records };
};

/** Loads a device + SIM by ICCID inside the actor's scope. */
const scopedSim = async (iccid, actor) => {
  const scope = await scopeFilters(actor);
  if (!scope) return null;
  const { filters, replacements } = scope;
  filters.push("d.iccid = :iccid");
  replacements.iccid = String(iccid ?? "").trim();
  const [row] = await sequelize.query(
    `SELECT TOP 1 d.device_id, d.iccid, d.imei, d.user_id, d.company_id, d.fk_backend_id,
            COALESCE(s.fk_integrator_code, d.fk_sim_type_id) AS sim_type_id,
            s.card_status, s.valid_till_date, s.ticket_id, s.ticket_status
     FROM portal_device_master d
     INNER JOIN sim_master s ON d.device_id = s.fk_product_id
     WHERE ${filters.join(" AND ")}`,
    { replacements, type: QueryTypes.SELECT }
  );
  return row || null;
};

const actionFor = (sim) => BUCKET_ACTION[bucketOf(sim.card_status, sim.valid_till_date)] || null;

/** Plans the SIM owner can buy for the action this SIM needs (used by the request popup). */
export const getRequestOptions = async (iccid, actor) => {
  const sim = await scopedSim(iccid, actor);
  if (!sim) return { status: 404, message: "SIM not found" };
  const action = actionFor(sim);
  if (!action) return { status: 400, message: "No request is available for this SIM status" };
  if (BLOCKED_TICKET_STATUSES.includes(String(sim.ticket_status || "").trim().toUpperCase())) {
    return { status: 400, message: `A request (${sim.ticket_id}) is already pending for this ICCID` };
  }

  const plans = await sequelize.query(
    `SELECT p.pk_plan_id, p.plan_rate, p.days, p.fk_category_id, p.fk_sub_category_id,
            p.fk_device_category_id, p.fk_device_subcategory_id, p.fk_integrator_code, p.fk_backend_id,
            p.fk_sim_profile_id, pc.category_name, sc.sub_category_name, sc.validityInDays,
            dc.device_category_name, ds.device_subcategory_name, sp.sim_profile_name, bk.BackendName
     FROM customer_plan_master p
     INNER JOIN master_plan_category pc ON pc.pk_category_id = p.fk_category_id
     INNER JOIN maste_plan_sub_category sc ON sc.pk_sub_category_id = p.fk_sub_category_id
     LEFT JOIN store_device_category dc ON dc.pk_device_category_id = p.fk_device_category_id
     LEFT JOIN store_device_subcategory ds ON ds.pk_device_subcategory_id = p.fk_device_subcategory_id
     LEFT JOIN master_sim_profile sp ON sp.pk_sim_profile_id = p.fk_sim_profile_id
     LEFT JOIN Backend_Master bk ON bk.BackendId = p.fk_backend_id
     WHERE p.company_id = :companyId AND p.user_id = :userId AND p.is_active = 1 AND p.is_deleted = 0
       AND pc.action_name = :action AND pc.is_deleted = 0 AND pc.is_active = 1
       AND p.fk_integrator_code = :simTypeId
       AND (:backendId IS NULL OR ISNULL(p.fk_backend_id, 0) IN (0, :backendId))
       AND p.plan_rate > 0
     ORDER BY p.plan_rate`,
    {
      replacements: {
        companyId: sim.company_id,
        userId: sim.user_id,
        action,
        simTypeId: Number(sim.sim_type_id),
        backendId: sim.fk_backend_id ?? null,
      },
      type: QueryTypes.SELECT,
    }
  );

  return { status: 200, message: "Request options fetched", data: { iccid: sim.iccid, imei: sim.imei, action, plans } };
};

/** Creates an activation / renewal request for one ICCID from a chosen customer plan. */
export const generateRequest = async ({ iccid, pk_plan_id, months } = {}, actor) => {
  const options = await getRequestOptions(iccid, actor);
  if (options.status !== 200) return options;
  const { action, plans } = options.data;
  const plan = plans.find((p) => String(p.pk_plan_id) === String(pk_plan_id));
  if (!plan) return { status: 400, message: "Select a valid plan" };

  const planMonths = Math.max(1, Math.round(Number(plan.validityInDays || plan.days || 30) / 30));
  const chosenMonths = Number(months) || planMonths;
  if (!Number.isInteger(chosenMonths) || chosenMonths < 1 || chosenMonths > 60) {
    return { status: 400, message: "Validity must be 1 to 60 months" };
  }

  return generateSimRequestLocal(
    {
      Iccid: options.data.iccid,
      action,
      months: chosenMonths,
      plan_cat_id: plan.fk_category_id,
      plan_sub_cat_id: plan.fk_sub_category_id,
      fk_device_category_id: plan.fk_device_category_id,
      fk_device_subcategory_id: plan.fk_device_subcategory_id,
      fk_integrator_code: plan.fk_integrator_code,
      fk_backend_id: plan.fk_backend_id,
      fk_sim_profile_id: plan.fk_sim_profile_id,
    },
    actor
  );
};

/** Refreshes a request's status (from Taisys when it has a Taisys id) and syncs it onto the SIM. */
export const checkRequestStatus = async (ticketId, actor) => {
  const ticket = String(ticketId ?? "").trim();
  if (!ticket) return { status: 400, message: "Ticket not available" };
  const sim = await sim_master.findOne({ where: { ticket_id: ticket }, raw: true });
  if (!sim || !(await scopedSim(sim.iccid, actor))) return { status: 404, message: "Ticket not found" };

  let req = await sim_activation_master.findOne({ where: { request_no: ticket }, raw: true })
    || await sim_activation_master.findOne({ where: { taisys_resultObj_c: ticket }, raw: true });
  if (req?.taisys_resultObj_c) {
    await getTaisysSimStatus(req.taisys_resultObj_c);
    req = await sim_activation_master.findOne({ where: { request_id: req.request_id }, raw: true });
  }
  const status = req?.int_request_status || sim.ticket_status || "PENDING";
  await sim_master.update({ ticket_status: status, last_updated_date: new Date() }, { where: { ticket_id: ticket } });

  // A finished request changes the SIM itself: pull fresh card status / validity.
  if (["COMPLETED", "SUCCESS", "APPROVED"].includes(String(status).toUpperCase())) {
    try {
      await updateSimDetailsByIccid(sim.iccid);
    } catch {
      // status is already saved; SIM refresh can be retried with Update SIM Details
    }
  }
  return {
    status: 200,
    message: `Request ${ticket}: ${status}`,
    data: { ticket_id: ticket, status, reason: req?.taisys_resultObj_r_reason || null },
  };
};

/** Pulls the latest SIM details from Taisys for one ICCID. */
export const updateSimDetail = async (iccid, actor) => {
  const sim = await scopedSim(iccid, actor);
  if (!sim) return { status: 404, message: "SIM not found" };
  const result = await updateSimDetailsByIccid(sim.iccid);
  const code = result.apiResponseCode || result.ApiResponseCode;
  const message = result.apiResponseMsg || result.ApiResponseMsg;
  if (code !== "LCM_001") return { status: 400, message: message || "Could not fetch SIM details" };
  return { status: 200, message: "SIM details updated", data: result };
};

/** Rejects a PENDING request and refunds the wallet. */
export const rejectRequest = async (ticketId, actor) => {
  const ticket = String(ticketId ?? "").trim();
  if (!ticket) return { status: 400, message: "Ticket not available" };
  return rejectTaisysSimRequest(actor, ticket);
};
