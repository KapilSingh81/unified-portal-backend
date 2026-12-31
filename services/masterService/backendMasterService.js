import { Op } from "sequelize";
import { Backend_Master, sim_master, customer_plan_master } from "../../models/index.js";
import { findPage } from "../../utils/listPaging.js";

export const getBackendList = async (paging = null) =>
  findPage(Backend_Master, { where: { IsDeleted: 0 }, order: [["BackendId", "ASC"]], raw: true }, paging, ["BackendName"]);

export const addBackend = async ({ BackendName }, userId) => {
  const name = String(BackendName || "").trim();
  if (!name) return { status: 400, message: "BackendName is required" };
  const dup = await Backend_Master.findOne({ where: { BackendName: name, IsDeleted: 0 } });
  if (dup) return { status: 409, message: "Backend already exists" };

  const row = await Backend_Master.create({
    BackendName: name,
    CreatedBy: String(userId || ""),
    CreatedDate: new Date(),
    IsDeleted: 0,
  });
  return { status: 201, message: "Backend added successfully", data: row };
};

export const updateBackend = async ({ BackendId, BackendName }, userId) => {
  const name = String(BackendName || "").trim();
  if (!BackendId || !name) return { status: 400, message: "BackendId and BackendName are required" };
  const dup = await Backend_Master.findOne({
    where: { BackendId: { [Op.ne]: BackendId }, BackendName: name },
  });
  if (dup) return { status: 409, message: "Backend already exists" };

  const existing = await Backend_Master.findByPk(BackendId);
  if (!existing) return { status: 404, message: "Backend not found" };

  await existing.update({
    BackendName: name,
    UpdatedBy: String(userId || ""),
    UpdatedDate: new Date(),
  });
  return { status: 200, message: "Backend updated successfully", data: existing };
};

export const deleteBackend = async ({ BackendId }, userId) => {
  const existing = await Backend_Master.findByPk(BackendId);
  if (!existing) return { status: 404, message: "Backend not found" };

  const [simUse, planUse] = await Promise.all([
    sim_master.count({ where: { fk_backend_id: BackendId } }),
    customer_plan_master.count({ where: { fk_backend_id: BackendId } }),
  ]);
  if (simUse > 0 || planUse > 0) {
    return { status: 400, message: "Cannot delete backend while referenced by SIMs or customer plans" };
  }

  await existing.update({
    IsDeleted: 1,
    UpdatedBy: String(userId || ""),
    UpdatedDate: new Date(),
  });
  return { status: 200, message: "Backend deleted successfully" };
};
