import { Op, QueryTypes } from "sequelize";
import { sequelize } from "../../config/db.config.js";
import { maste_plan_sub_category } from "../../models/index.js";

export const getPlanSubCategoryList = async (categoryId = null, subcategoryId = null) => {
  const filters = [];
  const replacements = {};
  if (categoryId && Number(categoryId) > 0) {
    filters.push("cat.pk_category_id = :categoryId");
    replacements.categoryId = Number(categoryId);
  }
  if (subcategoryId && Number(subcategoryId) > 0) {
    filters.push("sub.pk_sub_category_id = :subcategoryId");
    replacements.subcategoryId = Number(subcategoryId);
  }
  const extraWhere = filters.length ? `AND ${filters.join(" AND ")}` : "";

  return sequelize.query(
    `SELECT cat.pk_category_id AS plan_category_id,
            cat.category_name,
            sub.pk_sub_category_id,
            sub.sub_category_name,
            ISNULL(sub.validityInDays, 0) AS validityInDays
     FROM master_plan_category cat
     INNER JOIN maste_plan_sub_category sub ON cat.pk_category_id = sub.fk_category_id
     WHERE cat.is_deleted = 0 AND cat.is_active = 1
       AND sub.is_deleted = 0 AND sub.is_active = 1 ${extraWhere}`,
    { replacements, type: QueryTypes.SELECT }
  );
};

export const createPlanSubCategory = async ({ fk_category_id, sub_category_name, validityInDays }, userId) => {
  const name = String(sub_category_name || "").trim();
  if (!fk_category_id || !name || !(Number(validityInDays) > 0)) {
    return { status: 400, message: "fk_category_id, sub_category_name and validityInDays (> 0) are required" };
  }
  const dup = await maste_plan_sub_category.findOne({
    where: {
      fk_category_id: Number(fk_category_id),
      is_deleted: false,
      [Op.and]: sequelize.where(sequelize.fn("LOWER", sequelize.col("sub_category_name")), name.toLowerCase()),
    },
  });
  if (dup) return { status: 409, message: "Plan subcategory already exists" };

  const now = new Date();
  const row = await maste_plan_sub_category.create({
    fk_category_id: Number(fk_category_id),
    sub_category_name: name,
    validityInDays: Number(validityInDays),
    days: Number(validityInDays),
    extra_days: 0,
    plan_rate: 0,
    created_by: userId || null,
    created_on: now,
    updated_on: now,
    deleted_on: now,
    is_active: true,
    is_deleted: false,
  });
  return { status: 201, message: "Plan subcategory created successfully", data: row };
};

export const updatePlanSubCategory = async ({ pk_sub_category_id, sub_category_name, validityInDays }, userId) => {
  const name = String(sub_category_name || "").trim();
  if (!pk_sub_category_id || !name || !(Number(validityInDays) > 0)) {
    return { status: 400, message: "pk_sub_category_id, sub_category_name and validityInDays (> 0) are required" };
  }
  const dup = await maste_plan_sub_category.findOne({
    where: {
      pk_sub_category_id: { [Op.ne]: pk_sub_category_id },
      is_deleted: false,
      [Op.and]: sequelize.where(sequelize.fn("LOWER", sequelize.col("sub_category_name")), name.toLowerCase()),
    },
  });
  if (dup) return { status: 409, message: "Plan subcategory already exists" };

  const existing = await maste_plan_sub_category.findOne({ where: { pk_sub_category_id, is_deleted: false } });
  if (!existing) return { status: 404, message: "Plan subcategory not found" };

  await existing.update({
    sub_category_name: name,
    validityInDays: Number(validityInDays),
    updated_by: userId || null,
    updated_on: new Date(),
  });
  return { status: 200, message: "Plan subcategory updated successfully", data: existing };
};

export const deletePlanSubCategory = async ({ pk_sub_category_id }, userId) => {
  const existing = await maste_plan_sub_category.findOne({ where: { pk_sub_category_id, is_deleted: false } });
  if (!existing) return { status: 404, message: "Plan subcategory not found" };
  await existing.update({
    is_deleted: true,
    is_active: false,
    deleted_by: userId || null,
    deleted_on: new Date(),
  });
  return { status: 200, message: "Plan subcategory deleted successfully" };
};
