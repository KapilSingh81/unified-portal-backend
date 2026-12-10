import { QueryTypes } from "sequelize";
import { sequelize } from "../../config/db.config.js";
import { master_sim_profile } from "../../models/index.js";
import { resolveAccessibleUserIds } from "../../middleware/portalAuth.js";
import { computeSimDuration, getPlanActionForSim } from "./deviceMasterService.js";

export const getCustomerDeviceDetail = async (actor, imeiNo) => {
  const imei = String(imeiNo || "").trim();
  if (imei.length !== 15) return { status: 400, message: "IMEI must be 15 digits" };

  const allowedIds = await resolveAccessibleUserIds(actor);
  if (!allowedIds?.length) return { status: 404, message: "No devices found" };

  const filters = ["d.is_deleted = 0", "d.imei = :imei"];
  const replacements = { imei };
  if (!actor.isSuperAdmin) {
    filters.push("d.company_id = :companyId");
    replacements.companyId = actor.companyId;
  }
  if (!actor.isAdmin) {
    filters.push("(d.user_id IN (:userIds) OR d.assigned_by_user_id IN (:userIds))");
    replacements.userIds = allowedIds;
  }

  const rows = await sequelize.query(
    `SELECT d.device_id, d.uid, d.imei, d.iccid,
            d.company_id, c.name AS CompanyName,
            d.user_id, CONCAT(um.first_name, ' ', ISNULL(um.last_name, '')) AS OwnerName,
            d.assigned_by_user_id,
            dsc.device_subcategory_name,
            s.activated_date, s.alloted_date, s.card_state, s.card_status,
            s.first_imsi, s.first_sim, s.first_status, s.first_tsp,
            s.fk_integrator_code, s.valid_till_date, si.integrator_name
     FROM portal_device_master d
     LEFT JOIN sim_master s ON d.device_id = s.fk_product_id
     LEFT JOIN sim_integrator_master si ON s.fk_integrator_code = si.integrator_code
     LEFT JOIN store_device_subcategory dsc ON d.fk_device_type_id = dsc.pk_device_subcategory_id
     LEFT JOIN company_master c ON d.company_id = c.id
     LEFT JOIN user_master um ON d.user_id = um.id
     WHERE ${filters.join(" AND ")}`,
    { replacements, type: QueryTypes.SELECT }
  );
  if (!rows.length) return { status: 404, message: "No device found" };

  const enriched = rows.map((r) => {
    let deviceStatus = r.card_status;
    let expiredInDays = 0;
    if (r.valid_till_date) {
      const diff = Math.floor((Date.now() - new Date(r.valid_till_date).getTime()) / 86400000);
      expiredInDays = Math.abs(diff);
      if (diff >= -14 && diff <= -1) deviceStatus = "Expiry Soon";
      else if (diff >= 0 && diff <= 30) deviceStatus = "Expired";
      else if (diff >= 31 && diff <= 90) deviceStatus = "Re-Activation";
      else if (diff > 90) deviceStatus = "PD";
      else deviceStatus = "Active";
    }
    return { ...r, device_status: deviceStatus, expired_in_days: expiredInDays };
  });

  return { status: 200, message: "Device details fetched", data: enriched };
};

export const getCustomerDeviceDetailV2 = async (actor, imeiNo) => {
  const q = `%${String(imeiNo || "").trim()}%`;
  const allowedIds = await resolveAccessibleUserIds(actor);
  if (!allowedIds?.length) return [];

  const filters = ["d.is_deleted = 0", "(d.imei LIKE :q OR d.iccid LIKE :q)"];
  const replacements = { q };
  if (!actor.isSuperAdmin) {
    filters.push("d.company_id = :companyId");
    replacements.companyId = actor.companyId;
  }
  if (!actor.isAdmin) {
    filters.push("(d.user_id IN (:userIds) OR d.assigned_by_user_id IN (:userIds))");
    replacements.userIds = allowedIds;
  }

  const rows = await sequelize.query(
    `SELECT d.*, u.device_sno, u.activation_string,
            s.first_sim, s.first_tsp, s.first_status, s.second_sim, s.second_tsp, s.second_status,
            s.card_state, s.card_status, s.activated_date, s.valid_till_date, s.fk_integrator_code, s.ticket_validity,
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
     WHERE ${filters.join(" AND ")}`,
    { replacements, type: QueryTypes.SELECT }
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
    const planCat = Number(r.fk_integrator_code) === 1 ? await getPlanActionForSim(r) : null;
    const inDays = r.valid_till_date
      ? Math.round((new Date(r.valid_till_date).setHours(0, 0, 0, 0) - new Date().setHours(0, 0, 0, 0)) / 86400000)
      : 0;

    enriched.push({
      ...r,
      card_state: r.card_state ? String(r.card_state).toUpperCase() : r.card_state,
      card_status: r.card_status ? String(r.card_status).toUpperCase() : r.card_status,
      in_days: inDays,
      r_validity: r.ticket_validity ?? 0,
      sim_profile: profile,
      sim_duration: computeSimDuration(r.activated_date, r.valid_till_date),
      plan_service: planCat || "No Service",
      owner_id: r.user_id,
      owner_name: r.OwnerOrg || r.OwnerName || r.CompanyName || "",
    });
  }

  return enriched;
};
