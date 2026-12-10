import { Op } from "sequelize";
import { master_sim_profile } from "../../models/index.js";

export const getMasterSimProfileList = async ({ pageNumber = 1, pageSize = 25, search = null } = {}) => {
  const where = { Deleted: false };
  if (search && String(search).trim()) {
    const q = `%${String(search).trim()}%`;
    where[Op.or] = [
      { sim_profile_name: { [Op.like]: q } },
      { first_sim_profile: { [Op.like]: q } },
      { second_sim_profile: { [Op.like]: q } },
      { third_sim_profile: { [Op.like]: q } },
    ];
  }
  const page = Math.max(1, Number(pageNumber) || 1);
  const limit = Math.max(1, Math.min(200, Number(pageSize) || 25));
  const { count, rows } = await master_sim_profile.findAndCountAll({
    where,
    order: [["pk_sim_profile_id", "ASC"]],
    offset: (page - 1) * limit,
    limit,
    raw: true,
  });
  return { Data: rows, TotalCount: count, PageNumber: page, PageSize: limit };
};

export const getMasterSimProfileById = async (id) =>
  master_sim_profile.findOne({ where: { pk_sim_profile_id: id, Deleted: false }, raw: true });

export const createMasterSimProfile = async (dto, userId) => {
  const name = String(dto.sim_profile_name || "").trim();
  if (!name) return { status: 400, message: "sim_profile_name is required" };
  const dup = await master_sim_profile.findOne({ where: { Deleted: false, sim_profile_name: name } });
  if (dup) return { status: 409, message: "SIM profile name already exists" };

  const row = await master_sim_profile.create({
    sim_profile_name: name,
    first_sim_profile: dto.first_sim_profile || "",
    second_sim_profile: dto.second_sim_profile || "",
    third_sim_profile: dto.third_sim_profile || null,
    CreatedBy: userId || null,
    CreatedDate: new Date(),
    Deleted: false,
  });
  return { status: 201, message: "SIM profile created successfully", data: row };
};

export const updateMasterSimProfile = async (dto, userId) => {
  const existing = await master_sim_profile.findOne({ where: { pk_sim_profile_id: dto.pk_sim_profile_id, Deleted: false } });
  if (!existing) return { status: 404, message: "SIM profile not found" };

  await existing.update({
    sim_profile_name: dto.sim_profile_name ?? existing.sim_profile_name,
    first_sim_profile: dto.first_sim_profile ?? existing.first_sim_profile,
    second_sim_profile: dto.second_sim_profile ?? existing.second_sim_profile,
    third_sim_profile: dto.third_sim_profile !== undefined ? dto.third_sim_profile : existing.third_sim_profile,
    UpdatedBy: userId || null,
    UpdatedDate: new Date(),
  });
  return { status: 200, message: "SIM profile updated successfully", data: existing };
};

export const deleteMasterSimProfile = async (id, userId) => {
  const existing = await master_sim_profile.findOne({ where: { pk_sim_profile_id: id, Deleted: false } });
  if (!existing) return { status: 404, message: "SIM profile not found" };
  await existing.update({ Deleted: true, DeletedDate: new Date(), DeletedBy: userId || null });
  return { status: 200, message: "SIM profile deleted successfully" };
};
