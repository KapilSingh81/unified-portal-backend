import bcrypt from "bcrypt";
import { Op, QueryTypes } from "sequelize";
import { sequelize } from "../../config/db.config.js";
import { userModel, user_profile, master_support_group } from "../../models/index.js";

export const getSupportGroupList = async (actor) =>
  master_support_group.findAll({
    where: { IsActive: true, ...(actor.isSuperAdmin ? {} : { [Op.or]: [{ company_id: actor.companyId }, { company_id: null }] }) },
    attributes: ["support_group_id", "support_group_name"],
    raw: true,
  });

export const getSupportMemberList = async (roleId, actor) => {
  const filters = ["u.is_deleted = 0", "ISNULL(up.is_support_member, 0) = 1"];
  const replacements = { companyId: actor.companyId };
  if (!actor.isSuperAdmin) filters.push("u.company_id = :companyId");
  if (!actor.isAdmin) {
    filters.push("u.parentId = :userId");
    replacements.userId = actor.userId;
  }
  if (roleId) {
    filters.push("u.role_id = :roleId");
    replacements.roleId = roleId;
  }

  return sequelize.query(
    `SELECT u.id AS user_id, u.role_id, u.first_name, u.last_name, u.contact, u.email,
            up.org_name, u.parentId, u.status, r.name AS role_name,
            CONCAT(p.first_name, ' ', ISNULL(p.last_name, '')) AS parent_name
     FROM user_master u
     LEFT JOIN user_profile up ON u.id = up.user_id
     LEFT JOIN role_master r ON u.role_id = r.id
     LEFT JOIN user_master p ON u.parentId = p.id
     WHERE ${filters.join(" AND ")}`,
    { replacements, type: QueryTypes.SELECT }
  );
};

export const getSupportMemberById = async (supportId, actor) =>
  sequelize.query(
    `SELECT u.id AS user_id, u.company_id, u.role_id, u.first_name, u.last_name, u.contact, u.email,
            up.org_name, u.parentId, u.status, r.name AS role_name,
            CONCAT(p.first_name, ' ', ISNULL(p.last_name, '')) AS parent_name
     FROM user_master u
     LEFT JOIN user_profile up ON u.id = up.user_id
     LEFT JOIN role_master r ON u.role_id = r.id
     LEFT JOIN user_master p ON u.parentId = p.id
     WHERE u.id = :supportId AND u.company_id = :companyId AND u.is_deleted = 0`,
    { replacements: { supportId, companyId: actor.companyId }, type: QueryTypes.SELECT }
  );

export const addSupportMember = async (dto, actor) => {
  const roleId = dto.role_id || actor.roleId;
  if (!actor.isAdmin && !actor.isSubchildCreate) {
    return { status: 403, message: "You are not allowed to add support members" };
  }

  const orConds = [];
  if (dto.contact || dto.MobileNo) orConds.push({ contact: String(dto.contact || dto.MobileNo).trim() });
  if (dto.email || dto.Email) orConds.push({ email: String(dto.email || dto.Email).trim().toLowerCase() });
  if (orConds.length) {
    const dup = await userModel.findOne({ where: { [Op.or]: orConds, is_deleted: false } });
    if (dup) return { status: 409, message: "Duplicate contact or email" };
  }

  const passwordHash = await bcrypt.hash(dto.password || "Support@123", 10);
  const userName = dto.user_name || dto.email || dto.Email || dto.contact || dto.MobileNo;
  const created = await sequelize.transaction(async (transaction) => {
    const u = await userModel.create(
      {
        company_id: actor.companyId,
        role_id: roleId,
        parentId: actor.userId,
        first_name: dto.first_name || dto.FirstName || dto.ContactPersonName || "Support",
        last_name: dto.last_name || dto.LastName || null,
        contact: dto.contact || dto.MobileNo || null,
        email: (dto.email || dto.Email || `${userName}@support.local`).toLowerCase(),
        user_name: String(userName),
        password: passwordHash,
        status: true,
        is_deleted: false,
      },
      { transaction }
    );
    await user_profile.create(
      {
        user_id: u.id,
        company_id: actor.companyId,
        org_name: dto.org_name || null,
        is_support_member: true,
        support_group_id: dto.support_group_id || null,
        updated_by: actor.userId,
        updated_on: new Date(),
      },
      { transaction }
    );
    return u;
  });
  return { status: 201, message: "Support member added", data: created };
};

export const updateSupportMember = async (dto, actor) => {
  const targetId = dto.user_id || dto.supportId;
  const existing = await userModel.findOne({
    where: { id: targetId, company_id: actor.companyId, is_deleted: false },
  });
  if (!existing) return { status: 404, message: "Support member not found" };

  await existing.update({
    first_name: dto.first_name ?? dto.FirstName ?? existing.first_name,
    last_name: dto.last_name ?? dto.LastName ?? existing.last_name,
    contact: dto.contact ?? dto.MobileNo ?? existing.contact,
    email: dto.email ?? dto.Email ?? existing.email,
    role_id: dto.role_id ?? existing.role_id,
  });
  return { status: 200, message: "Support member updated", data: existing };
};

export const deleteSupportMember = async (supportId, actor) => {
  const existing = await userModel.findOne({
    where: { id: supportId, company_id: actor.companyId, is_deleted: false },
  });
  if (!existing) return { status: 404, message: "Support member not found" };
  await existing.update({ is_deleted: true, status: false });
  return { status: 200, message: "Support member deleted" };
};
