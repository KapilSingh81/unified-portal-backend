import { Op } from "sequelize";
import { RTO_Master } from "../../models/index.js";
import { queryPage } from "../../utils/listPaging.js";

export const getRtoList = async ({ pk_StateId } = {}, paging = null) => {
  const stateFilter = Number(pk_StateId) > 0 ? "AND e.pk_StateId = :stateId" : "";
  return queryPage(
    `SELECT e.RTOId, e.RTOCode, e.RTOName, s.StateId AS pk_StateId, s.StateName AS pk_StateName, e.IsDeleted
     FROM RTO_Master e
     INNER JOIN State_Master s ON e.pk_StateId = s.StateId
     WHERE e.IsDeleted = 0 ${stateFilter}`,
    {
      orderBy: "RTOName, RTOId",
      searchIn: ["RTOCode", "RTOName", "pk_StateName"],
      replacements: { stateId: Number(pk_StateId || 0) },
    },
    paging
  );
};

export const addRto = async ({ RTOCode, RTOName, pk_StateId, CreatedBy }) => {
  const name = String(RTOName || "").trim();
  const code = String(RTOCode || "").trim();
  if (!name || !code || !pk_StateId) {
    return { status: 400, message: "RTOCode, RTOName and pk_StateId are required" };
  }
  const dup = await RTO_Master.findOne({ where: { RTOName: name, IsDeleted: 0 } });
  if (dup) return { status: 409, message: "RTO already exists" };

  const row = await RTO_Master.create({
    RTOCode: code,
    RTOName: name,
    pk_StateId: Number(pk_StateId),
    CreatedBy: String(CreatedBy ?? ""),
    CreatedDate: new Date(),
    IsDeleted: 0,
  });
  return { status: 201, message: "RTO added successfully", data: row };
};

export const updateRto = async ({ RTOId, RTOCode, RTOName, pk_StateId, UpdatedBy }) => {
  const name = String(RTOName || "").trim();
  if (!RTOId || !name) return { status: 400, message: "RTOId and RTOName are required" };

  const dup = await RTO_Master.findOne({
    where: { RTOId: { [Op.ne]: RTOId }, RTOName: name },
  });
  if (dup) return { status: 409, message: "RTO already exists" };

  const existing = await RTO_Master.findByPk(RTOId);
  if (!existing) return { status: 404, message: "RTO not found" };

  await existing.update({
    RTOCode: RTOCode ?? existing.RTOCode,
    RTOName: name,
    pk_StateId: pk_StateId !== undefined ? Number(pk_StateId) : existing.pk_StateId,
    UpdatedBy: String(UpdatedBy ?? ""),
    UpdatedDate: new Date(),
  });
  return { status: 200, message: "RTO updated successfully", data: existing };
};
