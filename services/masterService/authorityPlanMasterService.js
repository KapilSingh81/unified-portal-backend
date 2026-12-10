import { Op, QueryTypes } from "sequelize";
import { sequelize } from "../../config/db.config.js";
import { authority_plan_Master } from "../../models/index.js";

export const getAuthorityPlanList = async () =>
  sequelize.query(
    `SELECT s.authority_Name AS authority_name, e.fk_authority_Id, e.IsActive,
            e.IsDeleted, e.pk_plan_id, e.plan_description, e.plan_name, e.plan_rate, e.validity_in_days
     FROM authority_plan_Master e
     INNER JOIN authority_Master s ON e.fk_authority_Id = s.authority_Id
     WHERE s.Deleted = 0 AND e.IsDeleted = 0`,
    { type: QueryTypes.SELECT }
  );

export const addAuthorityPlan = async ({
  fk_authority_Id,
  plan_name,
  plan_description,
  plan_rate,
  validity_in_days,
  CreatedBy,
}) => {
  const name = String(plan_name || "").trim();
  if (!fk_authority_Id || !name) return { status: 400, message: "fk_authority_Id and plan_name are required" };
  const dup = await authority_plan_Master.findOne({
    where: { fk_authority_Id: Number(fk_authority_Id), plan_name: name, IsDeleted: 0 },
  });
  if (dup) return { status: 409, message: "Authority plan already exists" };

  const row = await authority_plan_Master.create({
    fk_authority_Id: Number(fk_authority_Id),
    plan_name: name,
    plan_description: plan_description || "",
    plan_rate: Number(plan_rate || 0),
    validity_in_days: Number(validity_in_days || 0),
    CreatedBy: String(CreatedBy ?? ""),
    CreatedDate: new Date(),
    IsActive: 1,
    IsDeleted: 0,
  });
  return { status: 201, message: "Authority plan added successfully", data: row };
};

export const updateAuthorityPlan = async ({
  pk_plan_id,
  plan_name,
  plan_description,
  plan_rate,
  validity_in_days,
  UpdatedBy,
}) => {
  const name = String(plan_name || "").trim();
  if (!pk_plan_id || !name) return { status: 400, message: "pk_plan_id and plan_name are required" };
  const dup = await authority_plan_Master.findOne({
    where: { pk_plan_id: { [Op.ne]: pk_plan_id }, plan_name: name },
  });
  if (dup) return { status: 409, message: "Authority plan already exists" };

  const existing = await authority_plan_Master.findByPk(pk_plan_id);
  if (!existing) return { status: 404, message: "Authority plan not found" };

  await existing.update({
    plan_name: name,
    plan_description: plan_description ?? existing.plan_description,
    plan_rate: plan_rate !== undefined ? Number(plan_rate) : existing.plan_rate,
    validity_in_days: validity_in_days !== undefined ? Number(validity_in_days) : existing.validity_in_days,
    UpdatedBy: String(UpdatedBy ?? ""),
    UpdatedDate: new Date(),
  });
  return { status: 200, message: "Authority plan updated successfully", data: existing };
};
