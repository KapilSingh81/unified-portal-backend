import { QueryTypes } from "sequelize";
import { sequelize } from "../../config/db.config.js";
import {
  userModel,
  master_plan_category,
  master_sim_profile,
  customer_service_mapping,
} from "../../models/index.js";

export const createCustomerServiceAccess = async (targetUserId, serviceId, profileId, actor) => {
  const sId = Number(serviceId);
  const pId = Number(profileId);
  if (!targetUserId || !(sId > 0 && pId > 0)) return { status: 400, message: "Invalid IDs" };

  const [user, service, profile] = await Promise.all([
    userModel.findOne({ where: { id: targetUserId, status: true, is_deleted: false } }),
    master_plan_category.findOne({ where: { pk_category_id: sId, is_active: true, is_deleted: false } }),
    master_sim_profile.findOne({ where: { pk_sim_profile_id: pId, Deleted: false } }),
  ]);
  if (!user || !service || !profile) {
    return { status: 404, message: "User, service category, or SIM profile not found" };
  }
  if (!actor.isSuperAdmin && user.company_id !== actor.companyId) {
    return { status: 403, message: "Access denied for cross-company user" };
  }

  const dup = await customer_service_mapping.findOne({
    where: { user_id: user.id, fk_service_id: sId, fk_sim_profile_id: pId, is_deleted: false },
  });
  if (dup) return { status: 400, message: "Already have access !" };

  const now = new Date();
  const row = await customer_service_mapping.create({
    company_id: user.company_id,
    user_id: user.id,
    fk_service_id: sId,
    fk_sim_profile_id: pId,
    created_by: actor.userId,
    deleted_by: actor.userId,
    created_on: now,
    deleted_on: now,
    is_deleted: false,
  });
  return { status: 201, message: "User service access granted", data: row };
};

export const deleteCustomerServiceAccess = async (targetUserId, serviceId, profileId, actor) => {
  const where = {
    user_id: targetUserId,
    fk_service_id: Number(serviceId),
    fk_sim_profile_id: Number(profileId),
    is_deleted: false,
  };
  if (!actor.isSuperAdmin) where.company_id = actor.companyId;
  const existing = await customer_service_mapping.findOne({ where });
  if (!existing) return { status: 404, message: "User service mapping not found" };
  await existing.update({ is_deleted: true, deleted_by: actor.userId, deleted_on: new Date() });
  return { status: 200, message: "User service access removed" };
};

export const customerServiceAccessList = async (targetUserId, actor) => {
  const companyFilter = actor.isSuperAdmin ? "" : "AND a.company_id = :companyId";
  return sequelize.query(
    `SELECT a.pk_user_service_map_id, a.company_id, a.user_id, a.fk_service_id, a.created_on, a.created_by,
            a.deleted_by, a.deleted_on, a.is_deleted, a.fk_sim_profile_id,
            CONCAT(u.first_name, ' ', ISNULL(u.last_name, '')) AS Customer_Name,
            up.org_name AS Org_Name, comp.name AS CompanyName,
            c.category_name AS ServiceName, p.sim_profile_name AS SimProfile
     FROM customer_service_mapping a
     LEFT JOIN user_master u ON a.user_id = u.id
     LEFT JOIN user_profile up ON u.id = up.user_id
     LEFT JOIN company_master comp ON a.company_id = comp.id
     LEFT JOIN master_plan_category c ON a.fk_service_id = c.pk_category_id
     LEFT JOIN master_sim_profile p ON a.fk_sim_profile_id = p.pk_sim_profile_id
     WHERE a.user_id = :userId ${companyFilter} AND ISNULL(a.is_deleted, 0) = 0`,
    { replacements: { userId: targetUserId, companyId: actor.companyId }, type: QueryTypes.SELECT }
  );
};
