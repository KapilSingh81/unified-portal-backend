import { QueryTypes } from "sequelize";
import { sequelize } from "../../config/db.config.js";
import {
  userModel,
  master_plan_category,
  maste_plan_sub_category,
  customer_plan_master,
  store_device_category,
  store_device_subcategory,
  Backend_Master,
  master_sim_profile,
  sim_integrator_master,
} from "../../models/index.js";

export const createDevicePlan = async (reqBody, actor) => {
  const targetUserId = reqBody.user_id || reqBody.CustomerId || reqBody.customerId || actor.userId;
  const user = await userModel.findOne({
    where: { id: targetUserId, status: true, is_deleted: false },
    raw: true,
  });
  if (!user) return { status: 404, message: "User not found" };
  if (!actor.isSuperAdmin && user.company_id !== actor.companyId) {
    return { status: 403, message: "You can only configure plans for users in your own company" };
  }

  const categoryId = Number(reqBody.CategoryId ?? reqBody.categoryId);
  const subCategoryId = Number(reqBody.SubCategoryId ?? reqBody.subCategoryId);
  const deviceCategoryId = Number(reqBody.DeviceCategoryId ?? reqBody.deviceCategoryId);
  const deviceSubCategoryId = Number(reqBody.DeviceSubCategoryId ?? reqBody.deviceSubCategoryId);
  const integratorCode = Number(reqBody.IntegratorCode ?? reqBody.integratorCode ?? 0);
  const backendId = Number(reqBody.BackendId ?? reqBody.backendId ?? 0);
  const simProfileId = Number(reqBody.SimProfileId ?? reqBody.simProfileId ?? 0);
  const planRate = Number(reqBody.PlanRate ?? reqBody.planRate);
  const days = Number(reqBody.Days ?? reqBody.days ?? 1);

  if (days < 1 || days > 1000) return { status: 400, message: "Days must be between 1 and 1000" };
  if (!(planRate > 0 && planRate <= 10000)) return { status: 400, message: "PlanRate must be between 1 and 10000" };

  const [cat, subCat, devCat, devSubCat, backend, simProfile, integrator] = await Promise.all([
    master_plan_category.findOne({ where: { pk_category_id: categoryId, is_active: true, is_deleted: false } }),
    maste_plan_sub_category.findOne({ where: { pk_sub_category_id: subCategoryId, fk_category_id: categoryId, is_active: true, is_deleted: false } }),
    store_device_category.findOne({ where: { pk_device_category_id: deviceCategoryId, IsDeleted: 0 } }),
    store_device_subcategory.findOne({ where: { pk_device_subcategory_id: deviceSubCategoryId, fk_device_category_id: deviceCategoryId, IsDeleted: 0 } }),
    backendId ? Backend_Master.findOne({ where: { BackendId: backendId, IsDeleted: 0 } }) : Promise.resolve(true),
    simProfileId ? master_sim_profile.findOne({ where: { pk_sim_profile_id: simProfileId, Deleted: false } }) : Promise.resolve(true),
    integratorCode ? sim_integrator_master.findOne({ where: { integrator_code: integratorCode } }) : Promise.resolve(true),
  ]);

  if (!cat || !subCat || !devCat || !devSubCat || !backend || !simProfile || !integrator) {
    return { status: 400, message: "One or more master references are invalid or deleted" };
  }

  const dup = await customer_plan_master.findOne({
    where: {
      company_id: user.company_id,
      user_id: user.id,
      fk_category_id: categoryId,
      fk_sub_category_id: subCategoryId,
      fk_device_category_id: deviceCategoryId,
      fk_device_subcategory_id: deviceSubCategoryId,
      fk_integrator_code: integratorCode,
      fk_backend_id: backendId,
      fk_sim_profile_id: simProfileId,
      is_deleted: false,
    },
  });
  if (dup) return { status: 409, message: "User device plan already exists" };

  const startDate = new Date();
  const endDate = new Date(startDate.getTime() + Number(subCat.validityInDays || days) * 86400000);

  const plan = await customer_plan_master.create({
    company_id: user.company_id,
    user_id: user.id,
    role_id: user.role_id,
    fk_category_id: categoryId,
    fk_sub_category_id: subCategoryId,
    days: Number(subCat.days || days),
    extra_days: Number(subCat.extra_days || 0),
    plan_rate: planRate,
    plan_start_date: startDate,
    plan_end_date: endDate,
    fk_device_category_id: deviceCategoryId,
    fk_device_subcategory_id: deviceSubCategoryId,
    fk_integrator_code: integratorCode,
    fk_backend_id: backendId,
    fk_sim_profile_id: simProfileId,
    created_by: actor.userId,
    created_on: startDate,
    updated_on: startDate,
    deleted_on: startDate,
    is_active: true,
    is_deleted: false,
  });

  return { status: 201, message: "Device plan created successfully", data: plan.pk_plan_id };
};

export const getCustomerPlansPaginated = async ({ pageNumber = 1, pageSize = 10, search = "" } = {}, actor) => {
  const page = Math.max(1, Number(pageNumber) || 1);
  const limit = Math.max(1, Math.min(200, Number(pageSize) || 10));
  const offset = (page - 1) * limit;
  const searchVal = String(search || "").trim();

  const filters = ["p.is_deleted = 0"];
  const replacements = { offset, limit };
  if (!actor.isSuperAdmin) {
    filters.push("p.company_id = :companyId");
    replacements.companyId = actor.companyId;
  }
  if (!actor.isAdmin) {
    filters.push("p.user_id = :userId");
    replacements.userId = actor.userId;
  }
  if (searchVal) {
    filters.push(`(
      u.user_name LIKE :q OR
      u.first_name LIKE :q OR
      c.category_name LIKE :q OR
      sc.sub_category_name LIKE :q OR
      dc.device_category_name LIKE :q OR
      dsc.device_subcategory_name LIKE :q OR
      si.integrator_name LIKE :q OR
      ISNULL(b.BackendName, '') LIKE :q OR
      ISNULL(sp.sim_profile_name, '') LIKE :q
    )`);
    replacements.q = `%${searchVal}%`;
  }
  const whereSql = filters.join(" AND ");

  const [countRow] = await sequelize.query(
    `SELECT COUNT(*) AS TotalRecords
     FROM customer_plan_master p
     INNER JOIN user_master u ON p.user_id = u.id
     INNER JOIN master_plan_category c ON p.fk_category_id = c.pk_category_id
     INNER JOIN maste_plan_sub_category sc ON p.fk_sub_category_id = sc.pk_sub_category_id
     INNER JOIN store_device_category dc ON p.fk_device_category_id = dc.pk_device_category_id
     INNER JOIN store_device_subcategory dsc ON p.fk_device_subcategory_id = dsc.pk_device_subcategory_id
     INNER JOIN sim_integrator_master si ON p.fk_integrator_code = si.integrator_code
     LEFT JOIN Backend_Master b ON p.fk_backend_id = b.BackendId
     LEFT JOIN master_sim_profile sp ON p.fk_sim_profile_id = sp.pk_sim_profile_id
     WHERE ${whereSql}`,
    { replacements, type: QueryTypes.SELECT }
  );

  const rows = await sequelize.query(
    `SELECT p.pk_plan_id AS PlanId, p.company_id AS CompanyId, comp.name AS CompanyName,
            p.user_id AS UserId, CONCAT(u.first_name, ' ', ISNULL(u.last_name, '')) AS CustomerName,
            u.user_name AS UserName, up.org_name AS OrgName,
            p.fk_category_id AS CategoryId, c.category_name AS CategoryName,
            p.fk_sub_category_id AS SubCategoryId, sc.sub_category_name AS SubCategoryName,
            p.fk_device_category_id AS DeviceCategoryId, dc.device_category_name AS DeviceCategoryName,
            p.fk_device_subcategory_id AS DeviceSubCategoryId, dsc.device_subcategory_name AS DeviceSubCategoryName,
            p.fk_integrator_code AS IntegratorCode, si.integrator_name AS IntegratorName,
            p.fk_backend_id AS BackendId, b.BackendName,
            p.fk_sim_profile_id AS SimProfileId, sp.sim_profile_name AS SimProfileName,
            p.days AS Days, p.extra_days AS ExtraDays, p.plan_rate AS PlanRate,
            p.plan_start_date AS PlanStartDate, p.plan_end_date AS PlanEndDate, p.is_active AS IsActive
     FROM customer_plan_master p
     INNER JOIN user_master u ON p.user_id = u.id
     LEFT JOIN company_master comp ON p.company_id = comp.id
     LEFT JOIN user_profile up ON u.id = up.user_id
     INNER JOIN master_plan_category c ON p.fk_category_id = c.pk_category_id
     INNER JOIN maste_plan_sub_category sc ON p.fk_sub_category_id = sc.pk_sub_category_id
     INNER JOIN store_device_category dc ON p.fk_device_category_id = dc.pk_device_category_id
     INNER JOIN store_device_subcategory dsc ON p.fk_device_subcategory_id = dsc.pk_device_subcategory_id
     INNER JOIN sim_integrator_master si ON p.fk_integrator_code = si.integrator_code
     LEFT JOIN Backend_Master b ON p.fk_backend_id = b.BackendId
     LEFT JOIN master_sim_profile sp ON p.fk_sim_profile_id = sp.pk_sim_profile_id
     WHERE ${whereSql}
     ORDER BY p.pk_plan_id DESC
     OFFSET :offset ROWS FETCH NEXT :limit ROWS ONLY`,
    { replacements, type: QueryTypes.SELECT }
  );

  return { TotalRecords: countRow?.TotalRecords || 0, CurrentPage: page, PageSize: limit, Data: rows };
};

export const getCustomerPlanById = async (planId, actor) => {
  const companyFilter = actor.isSuperAdmin ? "" : "AND p.company_id = :companyId";
  const rows = await sequelize.query(
    `SELECT p.pk_plan_id AS PlanId, p.company_id AS CompanyId, p.user_id AS UserId,
            p.fk_category_id AS CategoryId, c.category_name AS CategoryName,
            p.fk_sub_category_id AS SubCategoryId, sc.sub_category_name AS SubCategoryName,
            p.fk_device_category_id AS DeviceCategoryId, dc.device_category_name AS DeviceCategoryName,
            p.fk_device_subcategory_id AS DeviceSubCategoryId, dsc.device_subcategory_name AS DeviceSubCategoryName,
            p.fk_integrator_code AS IntegratorCode, si.integrator_name AS IntegratorName,
            p.fk_backend_id AS BackendId, b.BackendName,
            p.fk_sim_profile_id AS SimProfileId, sp.sim_profile_name AS SimProfileName,
            p.days AS Days, p.extra_days AS ExtraDays, p.plan_rate AS PlanRate,
            p.plan_start_date AS PlanStartDate, p.plan_end_date AS PlanEndDate, p.is_active AS IsActive,
            p.created_by AS CreatedBy, p.created_on AS CreatedOn, p.updated_by AS UpdatedBy, p.updated_on AS UpdatedOn
     FROM customer_plan_master p
     INNER JOIN master_plan_category c ON p.fk_category_id = c.pk_category_id
     INNER JOIN maste_plan_sub_category sc ON p.fk_sub_category_id = sc.pk_sub_category_id
     INNER JOIN store_device_category dc ON p.fk_device_category_id = dc.pk_device_category_id
     INNER JOIN store_device_subcategory dsc ON p.fk_device_subcategory_id = dsc.pk_device_subcategory_id
     INNER JOIN sim_integrator_master si ON p.fk_integrator_code = si.integrator_code
     LEFT JOIN Backend_Master b ON p.fk_backend_id = b.BackendId
     LEFT JOIN master_sim_profile sp ON p.fk_sim_profile_id = sp.pk_sim_profile_id
     WHERE p.pk_plan_id = :planId AND p.is_deleted = 0 ${companyFilter}`,
    { replacements: { planId: Number(planId), companyId: actor.companyId }, type: QueryTypes.SELECT }
  );
  return rows[0] || null;
};

export const updateCustomerPlan = async (reqBody, actor) => {
  const planId = Number(reqBody.PlanId ?? reqBody.pk_plan_id);
  const where = { pk_plan_id: planId, is_deleted: false };
  if (!actor.isSuperAdmin) where.company_id = actor.companyId;
  const existing = await customer_plan_master.findOne({ where });
  if (!existing) return { status: 404, message: "User plan not found" };

  const catId = Number(reqBody.CategoryId ?? reqBody.fk_category_id ?? existing.fk_category_id);
  const subCatId = Number(reqBody.SubCategoryId ?? reqBody.fk_sub_category_id ?? existing.fk_sub_category_id);
  const [cat, subCat] = await Promise.all([
    master_plan_category.findByPk(catId),
    maste_plan_sub_category.findByPk(subCatId),
  ]);
  if (!cat || !subCat) return { status: 400, message: "Invalid CategoryId or SubCategoryId" };

  await existing.update({
    fk_category_id: catId,
    fk_sub_category_id: subCatId,
    fk_device_category_id: Number(reqBody.DeviceCategoryId ?? reqBody.fk_device_category_id ?? existing.fk_device_category_id),
    fk_device_subcategory_id: Number(reqBody.DeviceSubCategoryId ?? reqBody.fk_device_subcategory_id ?? existing.fk_device_subcategory_id),
    fk_integrator_code: Number(reqBody.IntegratorCode ?? reqBody.fk_integrator_code ?? existing.fk_integrator_code),
    fk_backend_id: Number(reqBody.BackendId ?? reqBody.fk_backend_id ?? existing.fk_backend_id),
    fk_sim_profile_id: Number(reqBody.SimProfileId ?? reqBody.fk_sim_profile_id ?? existing.fk_sim_profile_id),
    days: Number(reqBody.Days ?? reqBody.days ?? existing.days),
    extra_days: Number(reqBody.ExtraDays ?? reqBody.extra_days ?? existing.extra_days),
    plan_rate: Number(reqBody.PlanRate ?? reqBody.plan_rate ?? existing.plan_rate),
    plan_start_date: reqBody.PlanStartDate ? new Date(reqBody.PlanStartDate) : existing.plan_start_date,
    plan_end_date: reqBody.PlanEndDate ? new Date(reqBody.PlanEndDate) : existing.plan_end_date,
    is_active: reqBody.IsActive !== undefined ? Boolean(reqBody.IsActive) : existing.is_active,
    updated_by: actor.userId,
    updated_on: new Date(),
  });
  return { status: 200, message: "User plan updated successfully", data: existing };
};

export const deleteCustomerPlan = async (id, actor) => {
  const where = { pk_plan_id: Number(id), is_deleted: false };
  if (!actor.isSuperAdmin) where.company_id = actor.companyId;
  const existing = await customer_plan_master.findOne({ where });
  if (!existing) return { status: 404, message: "User plan not found" };
  await existing.update({ is_deleted: true, is_active: false, deleted_by: actor.userId, deleted_on: new Date() });
  return { status: 200, message: "User plan deleted successfully" };
};
