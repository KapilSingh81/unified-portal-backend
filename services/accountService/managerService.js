import { Op, QueryTypes } from "sequelize";
import { sequelize } from "../../config/db.config.js";
import { Manager_Master } from "../../models/index.js";

export const getManagerList = async ({ parent_user_id } = {}, actor) => {
  const filters = ["e.IsDeleted = 0"];
  const replacements = {};
  if (!actor.isSuperAdmin) {
    filters.push("e.company_id = :companyId");
    replacements.companyId = actor.companyId;
  }
  if (parent_user_id) {
    filters.push("e.parent_user_id = :parentUserId");
    replacements.parentUserId = parent_user_id;
  }

  return sequelize.query(
    `SELECT e.*, CONCAT(u.first_name, ' ', ISNULL(u.last_name, '')) AS ParentName
     FROM Manager_Master e
     LEFT JOIN user_master u ON e.parent_user_id = u.id
     WHERE ${filters.join(" AND ")}
     ORDER BY e.ManagerId DESC`,
    { replacements, type: QueryTypes.SELECT }
  );
};

export const addManager = async ({ ManagerName, MobileNo, Designation, parent_user_id }, actor) => {
  const name = String(ManagerName || "").trim();
  if (!name) return { status: 400, message: "ManagerName is required" };
  const dup = await Manager_Master.findOne({
    where: { company_id: actor.companyId, ManagerName: name, IsDeleted: 0 },
  });
  if (dup) return { status: 409, message: "Manager already exists" };

  const row = await Manager_Master.create({
    company_id: actor.companyId,
    parent_user_id: parent_user_id || actor.userId,
    ManagerName: name,
    MobileNo: MobileNo || "",
    Designation: Designation || "",
    CreatedBy: actor.userId,
    CreatedDate: new Date(),
    IsDeleted: 0,
  });
  return { status: 201, message: "Manager added successfully", data: row };
};

export const updateManager = async ({ ManagerId, ManagerName, MobileNo, Designation }, actor) => {
  const name = String(ManagerName || "").trim();
  if (!ManagerId || !name) return { status: 400, message: "ManagerId and ManagerName are required" };
  const dup = await Manager_Master.findOne({
    where: { ManagerId: { [Op.ne]: ManagerId }, company_id: actor.companyId, ManagerName: name, IsDeleted: 0 },
  });
  if (dup) return { status: 409, message: "Manager already exists" };

  const where = { ManagerId, IsDeleted: 0 };
  if (!actor.isSuperAdmin) where.company_id = actor.companyId;
  const existing = await Manager_Master.findOne({ where });
  if (!existing) return { status: 404, message: "Manager not found" };

  await existing.update({
    ManagerName: name,
    MobileNo: MobileNo ?? existing.MobileNo,
    Designation: Designation ?? existing.Designation,
    UpdatedBy: actor.userId,
    UpdatedDate: new Date(),
  });
  return { status: 200, message: "Manager updated successfully", data: existing };
};
