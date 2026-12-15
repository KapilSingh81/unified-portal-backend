import { master_branch } from "../../models/index.js";

export const getAllBranches = async (companyId) =>
  master_branch.findAll({
    where: { company_id: companyId, deleted: false },
    order: [["pk_branch_id", "DESC"]],
    raw: true,
  });

export const getBranchById = async (id, companyId) =>
  master_branch.findOne({ where: { pk_branch_id: Number(id), company_id: companyId, deleted: false }, raw: true });

export const addBranch = async (dto, actor) => {
  const now = new Date();
  return master_branch.create({
    company_id: dto.company_id && actor.isSuperAdmin ? dto.company_id : actor.companyId,
    branch_name: dto.branch_name || dto.BranchName,
    short_name: dto.short_name || dto.ShortName || "",
    created_by: actor.userId,
    update_by: actor.userId,
    created_date: now,
    update_date: now,
    deleted: false,
  });
};

export const updateBranch = async (dto, actor) => {
  const row = await master_branch.findOne({
    where: { pk_branch_id: Number(dto.pk_branch_id), company_id: actor.companyId, deleted: false },
  });
  if (!row) return null;
  await row.update({
    branch_name: dto.branch_name ?? row.branch_name,
    short_name: dto.short_name ?? row.short_name,
    update_by: actor.userId,
    update_date: new Date(),
  });
  return row;
};

export const deleteBranch = async (id, actor) => {
  const row = await master_branch.findOne({
    where: { pk_branch_id: Number(id), company_id: actor.companyId, deleted: false },
  });
  if (!row) return false;
  await row.update({ deleted: true, update_by: actor.userId, update_date: new Date() });
  return true;
};
