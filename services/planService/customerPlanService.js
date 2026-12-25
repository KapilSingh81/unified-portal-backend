import { QueryTypes } from "sequelize";
import { sequelize } from "../../config/db.config.js";
import { userModel, customer_plan_master, customer_plan_master_default } from "../../models/index.js";

export const customerPlanList = async (targetUserId, actor) => {
  const userId = targetUserId || actor.userId;
  const companyFilter = actor.isSuperAdmin ? "" : "AND a.company_id = :companyId";
  const rows = await sequelize.query(
    `SELECT a.*, u.first_name AS customer_name, u.user_name, up.org_name AS OrgName,
            COALESCE(NULLIF(r.rolename, ''), r.name) AS RoleName, comp.name AS CompanyName,
            c.category_name, sc.sub_category_name, ISNULL(sc.validityInDays, 0) AS validityInDays,
            dc.device_category_name, dsc.device_subcategory_name,
            si.integrator_name, b.BackendName, sp.sim_profile_name
     FROM customer_plan_master a
     LEFT JOIN user_master u ON a.user_id = u.id
     LEFT JOIN user_profile up ON u.id = up.user_id
     LEFT JOIN role_master r ON a.role_id = r.id
     LEFT JOIN company_master comp ON a.company_id = comp.id
     LEFT JOIN master_plan_category c ON a.fk_category_id = c.pk_category_id
     LEFT JOIN maste_plan_sub_category sc ON a.fk_sub_category_id = sc.pk_sub_category_id
     LEFT JOIN store_device_category dc ON a.fk_device_category_id = dc.pk_device_category_id
     LEFT JOIN store_device_subcategory dsc ON a.fk_device_subcategory_id = dsc.pk_device_subcategory_id
     LEFT JOIN sim_integrator_master si ON a.fk_integrator_code = si.integrator_code
     LEFT JOIN Backend_Master b ON a.fk_backend_id = b.BackendId
     LEFT JOIN master_sim_profile sp ON a.fk_sim_profile_id = sp.pk_sim_profile_id
     WHERE a.user_id = :userId ${companyFilter} AND a.is_active = 1 AND a.is_deleted = 0`,
    { replacements: { userId, companyId: actor.companyId }, type: QueryTypes.SELECT }
  );
  return rows.map((r) => ({ ...r, is_check: Number(r.days) === Number(r.validityInDays) }));
};

export const setDefaultCustomerPlan = async (targetUserId, actor) => {
  const user = await userModel.findOne({
    where: { id: targetUserId, status: true, is_deleted: false },
    raw: true,
  });
  if (!user) return { status: 404, message: "User not found" };
  if (!actor.isSuperAdmin && user.company_id !== actor.companyId) {
    return { status: 403, message: "Access denied for cross-company user" };
  }

  const defaults = await customer_plan_master_default.findAll({
    where: { is_active: true, is_deleted: false },
    raw: true,
  });
  if (!defaults.length) return { status: 404, message: "No default plans configured" };

  const now = new Date();
  await sequelize.transaction(async (transaction) => {
    await customer_plan_master.destroy({ where: { user_id: user.id }, transaction });
    await customer_plan_master.bulkCreate(
      defaults.map((d) => ({
        company_id: user.company_id,
        user_id: user.id,
        role_id: user.role_id,
        fk_category_id: d.fk_category_id,
        fk_sub_category_id: d.fk_sub_category_id,
        days: d.days,
        extra_days: d.extra_days,
        plan_rate: d.plan_rate,
        plan_start_date: d.plan_start_date || now,
        plan_end_date: d.plan_end_date || now,
        fk_device_category_id: d.fk_device_category_id,
        fk_device_subcategory_id: d.fk_device_subcategory_id,
        fk_integrator_code: d.fk_integrator_code,
        fk_backend_id: d.fk_backend_id,
        fk_sim_profile_id: d.fk_sim_profile_id,
        created_by: actor.userId,
        created_on: now,
        updated_on: now,
        deleted_on: now,
        is_active: true,
        is_deleted: false,
      })),
      { transaction }
    );
  });

  return { status: 200, message: "Default user plans applied successfully" };
};
