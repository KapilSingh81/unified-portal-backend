import { Op } from "sequelize";
import { State_Master } from "../../models/index.js";
import { findPage } from "../../utils/listPaging.js";

export const getStateList = async (paging = null) =>
  findPage(State_Master, {
    where: { IsDeleted: 0 },
    order: [["StateName", "ASC"], ["StateId", "ASC"]],
    raw: true,
  }, paging, ["StateName"]);

export const addState = async ({ StateName, CreatedBy }) => {
  const name = String(StateName || "").trim();
  if (!name) return { status: 400, message: "StateName is required" };

  const dup = await State_Master.findOne({ where: { StateName: name, IsDeleted: 0 } });
  if (dup) return { status: 409, message: "State already exists" };

  const row = await State_Master.create({
    StateName: name,
    CreatedBy: String(CreatedBy ?? ""),
    CreatedDate: new Date(),
    IsDeleted: 0,
  });
  return { status: 201, message: "State added successfully", data: row };
};

export const updateState = async ({ StateId, StateName, UpdatedBy }) => {
  const name = String(StateName || "").trim();
  if (!StateId || !name) return { status: 400, message: "StateId and StateName are required" };

  const dup = await State_Master.findOne({
    where: { StateId: { [Op.ne]: StateId }, StateName: name },
  });
  if (dup) return { status: 409, message: "State already exists" };

  const existing = await State_Master.findByPk(StateId);
  if (!existing) return { status: 404, message: "State not found" };

  await existing.update({
    StateName: name,
    UpdatedBy: String(UpdatedBy ?? ""),
    UpdatedDate: new Date(),
  });
  return { status: 200, message: "State updated successfully", data: existing };
};
