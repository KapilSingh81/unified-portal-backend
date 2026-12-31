import { Op } from "sequelize";
import { sequelize } from "../../config/db.config.js";
import { master_plan_category, sim_master } from "../../models/index.js";
import { findPage, queryPage } from "../../utils/listPaging.js";

const SEARCH_IN = ["category_name", "action_name"];

export const getPlanCategoryList = async (paging = null) =>
  findPage(master_plan_category, {
    where: { is_deleted: false, is_active: true },
    order: [["pk_category_id", "ASC"]],
    raw: true,
  }, paging, SEARCH_IN);

export const getPlanCategoryListByUserId = async (actor, paging = null) => {
  const effectiveUserId = actor.userId;
  return queryPage(
    `SELECT DISTINCT a.*
     FROM master_plan_category a
     INNER JOIN customer_service_mapping p ON a.pk_category_id = p.fk_service_id
     WHERE a.is_deleted = 0 AND a.is_active = 1
       AND p.company_id = :companyId
       AND p.user_id = :userId
       AND ISNULL(p.is_deleted, 0) = 0`,
    { orderBy: "pk_category_id", searchIn: SEARCH_IN, replacements: { companyId: actor.companyId, userId: effectiveUserId } },
    paging
  );
};

export const createPlanCategory = async ({ category_name, action_name }, userId) => {
  const name = String(category_name || "").trim();
  if (!name) return { status: 400, message: "category_name is required" };
  const dup = await master_plan_category.findOne({
    where: {
      is_deleted: false,
      [Op.and]: sequelize.where(sequelize.fn("LOWER", sequelize.col("category_name")), name.toLowerCase()),
    },
  });
  if (dup) return { status: 409, message: "Plan category already exists" };

  const now = new Date();
  const row = await master_plan_category.create({
    category_name: name,
    action_name: action_name || "",
    created_by: userId || null,
    created_on: now,
    updated_on: now,
    deleted_on: now,
    is_active: true,
    is_deleted: false,
  });
  return { status: 201, message: "Plan category created successfully", data: row };
};

export const updatePlanCategory = async ({ pk_category_id, category_name, action_name }, userId) => {
  const name = String(category_name || "").trim();
  if (!pk_category_id || !name) return { status: 400, message: "pk_category_id and category_name are required" };
  const dup = await master_plan_category.findOne({
    where: {
      pk_category_id: { [Op.ne]: pk_category_id },
      is_deleted: false,
      [Op.and]: sequelize.where(sequelize.fn("LOWER", sequelize.col("category_name")), name.toLowerCase()),
    },
  });
  if (dup) return { status: 409, message: "Plan category already exists" };

  const existing = await master_plan_category.findOne({ where: { pk_category_id, is_deleted: false } });
  if (!existing) return { status: 404, message: "Plan category not found" };

  await existing.update({
    category_name: name,
    action_name: action_name !== undefined ? action_name : existing.action_name,
    updated_by: userId || null,
    updated_on: new Date(),
  });
  return { status: 200, message: "Plan category updated successfully", data: existing };
};

export const deletePlanCategory = async ({ pk_category_id }, userId) => {
  const existing = await master_plan_category.findOne({ where: { pk_category_id, is_deleted: false } });
  if (!existing) return { status: 404, message: "Plan category not found" };
  await existing.update({
    is_deleted: true,
    is_active: false,
    deleted_by: userId || null,
    deleted_on: new Date(),
  });
  return { status: 200, message: "Plan category deleted successfully" };
};

export const getPlanCategoryListByIccid = async (iccid) => {
  const sim = await sim_master.findOne({ where: { iccid }, raw: true });
  if (!sim) return { status: 404, message: "SIM not found" };

  const categories = await master_plan_category.findAll({
    where: { is_deleted: false, is_active: true },
    raw: true,
  });

  const cardStatus = String(sim.card_status || "").toUpperCase();
  let allowedAction = null;
  if (cardStatus === "INACTIVE") allowedAction = "OP";
  else if (cardStatus === "SUSPENDED") allowedAction = "RN";
  else if (cardStatus === "TERMINATED") allowedAction = "RAC";
  else if (cardStatus === "ACTIVE" && sim.valid_till_date) {
    const today = new Date();
    today.setUTCHours(0, 0, 0, 0);
    const validTill = new Date(sim.valid_till_date);
    validTill.setUTCHours(0, 0, 0, 0);
    const diffDays = Math.round((validTill.getTime() - today.getTime()) / 86400000);
    if (diffDays > 30) allowedAction = "OPTP";
    else if (diffDays >= -30 && diffDays <= 30) allowedAction = "RN";
    else if (diffDays >= -60 && diffDays < -30) allowedAction = "RAC";
  }

  const data = categories.map((c) => ({
    pk_category_id: c.pk_category_id,
    category_name: c.category_name,
    action_name: c.action_name,
    p_status: Boolean(allowedAction && c.action_name === allowedAction),
  }));
  return { status: 200, message: "Plan categories fetched by ICCID", data };
};
