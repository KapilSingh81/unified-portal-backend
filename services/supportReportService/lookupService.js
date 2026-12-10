import { QueryTypes } from "sequelize";
import { sequelize } from "../../config/db.config.js";
import { getCompanyUserHierarchy } from "../../utils/portalHelpers.js";

/** Company & User dropdowns aligned with `company_master`, `role_master`, and `user_master`. */
export const portalCommonDropdowns = {
  getCompanyList: () =>
    sequelize.query(
      `SELECT name AS Text, CAST(id AS VARCHAR(36)) AS Value FROM company_master WHERE is_deleted = 0 AND status = 1 ORDER BY name`,
      { type: QueryTypes.SELECT }
    ),
  getRoleList: (companyId) =>
    sequelize.query(
      `SELECT name AS Text, CAST(id AS VARCHAR(36)) AS Value FROM role_master WHERE is_deleted = 0 AND status = 1 AND company_id = :companyId ORDER BY name`,
      { replacements: { companyId }, type: QueryTypes.SELECT }
    ),
  getUserList: (companyId) =>
    sequelize.query(
      `SELECT CONCAT(first_name, ' ', ISNULL(last_name, ''), ' (', user_name, ')') AS Text, CAST(id AS VARCHAR(36)) AS Value
       FROM user_master WHERE is_deleted = 0 AND status = 1 AND company_id = :companyId ORDER BY first_name`,
      { replacements: { companyId }, type: QueryTypes.SELECT }
    ),
  getIdProofTypeList: () =>
    sequelize.query(`SELECT IdType AS Text, CAST(Id AS VARCHAR) AS Value FROM IdProofTypes ORDER BY OrderNo, Id`, {
      type: QueryTypes.SELECT,
    }),
  getAssetTypeList: () =>
    sequelize.query(`SELECT AssetName AS Text, CAST(AssetId AS VARCHAR) AS Value FROM AssetTypes`, {
      type: QueryTypes.SELECT,
    }),
  getAssetSubTypeList: (assetId) =>
    sequelize.query(
      `SELECT AssetSubName AS Text, CAST(AssetSubId AS VARCHAR) AS Value FROM AssetSubTypes WHERE (:assetId = 0 OR AssetId = :assetId)`,
      { replacements: { assetId: Number(assetId || 0) }, type: QueryTypes.SELECT }
    ),
  getGeoFenceList: () =>
    sequelize.query(`SELECT StopName AS Text, CAST(StopId AS VARCHAR) AS Value FROM GeoFenceArea`, {
      type: QueryTypes.SELECT,
    }),
  getGeoFenceData: (geoFenceId) =>
    sequelize.query(`SELECT * FROM GeoFenceArea WHERE StopId = :id`, {
      replacements: { id: Number(geoFenceId) },
      type: QueryTypes.SELECT,
    }),
  getDeviceList: () =>
    sequelize.query(`SELECT ISNULL(IMEI, '') AS Text, CAST(ID AS VARCHAR) AS Value FROM Device_Master`, {
      type: QueryTypes.SELECT,
    }),
  getRequestStatusList: () =>
    sequelize.query(
      `SELECT request_status_name AS Text, CAST(request_status_id AS VARCHAR) AS Value FROM request_status ORDER BY request_status_id`,
      { type: QueryTypes.SELECT }
    ),
  getStateListOnDeviceType: () =>
    sequelize.query(
      `SELECT StateName AS Text, CAST(StateId AS VARCHAR) AS Value FROM State_Master WHERE IsDeleted = 0 ORDER BY StateName`,
      { type: QueryTypes.SELECT }
    ),
  getPlanListBasedOnState: (stateId) =>
    sequelize.query(
      `SELECT CONCAT(a.authority_Name, ' ', p.plan_name, ' ', p.validity_in_days) AS Text,
              CAST(p.pk_plan_id AS VARCHAR) AS Value
       FROM authority_plan_Master p
       INNER JOIN authority_Master a ON p.fk_authority_Id = a.authority_Id
       WHERE a.pk_state_id = :stateId AND p.IsDeleted = 0 AND a.Deleted = 0`,
      { replacements: { stateId: Number(stateId || 0) }, type: QueryTypes.SELECT }
    ),
  getPaymentModeList: () =>
    sequelize.query(
      `SELECT payment_mode AS Text, CAST(payment_mode_id AS VARCHAR) AS Value FROM master_payment_mode ORDER BY payment_mode`,
      { type: QueryTypes.SELECT }
    ),
  getPaymentStatusList: () =>
    sequelize.query(
      `SELECT patment_status AS Text, CAST(payment_status_id AS VARCHAR) AS Value FROM master_payment_status`,
      { type: QueryTypes.SELECT }
    ),
  getSupportGroupDDList: (companyId) =>
    sequelize.query(
      `SELECT support_group_name AS Text, CAST(support_group_id AS VARCHAR) AS Value
       FROM master_support_group WHERE IsActive = 1 AND (company_id IS NULL OR company_id = :companyId) ORDER BY support_group_name`,
      { replacements: { companyId }, type: QueryTypes.SELECT }
    ),
  getComplaintDDList: () =>
    sequelize.query(`SELECT complaint_name AS Text, CAST(pk_complaint_id AS VARCHAR) AS Value FROM complaint_master WHERE IsDeleted = 0`, {
      type: QueryTypes.SELECT,
    }),
  getServiceDDList: () =>
    sequelize.query(`SELECT service_name AS Text, CAST(pk_service_id AS VARCHAR) AS Value FROM service_master WHERE IsDeleted = 0`, {
      type: QueryTypes.SELECT,
    }),
  getRefTypeDDList: () =>
    sequelize.query(`SELECT ref_type_name AS Text, CAST(pk_reftye_id AS VARCHAR) AS Value FROM master_refrence_type WHERE is_deleted = 0`, {
      type: QueryTypes.SELECT,
    }),
  getPriorityDDList: () =>
    sequelize.query(`SELECT priority_name AS Text, CAST(pk_priority_id AS VARCHAR) AS Value FROM master_complaint_priority`, {
      type: QueryTypes.SELECT,
    }),
  getSimTypeList: () =>
    sequelize.query(`SELECT integrator_name AS Text, CAST(integrator_code AS VARCHAR) AS Value FROM sim_integrator_master ORDER BY integrator_name DESC`, {
      type: QueryTypes.SELECT,
    }),
  getDeviceMakeList: () =>
    sequelize.query(`SELECT device_make_name AS Text, CAST(pk_device_make_id AS VARCHAR) AS Value FROM master_device_make WHERE is_deleted = 0`, {
      type: QueryTypes.SELECT,
    }),
  getDeviceModelListByMakeId: (makeId) =>
    sequelize.query(
      `SELECT device_model_name AS Text, CAST(pk_device_model_id AS VARCHAR) AS Value FROM master_device_make_model WHERE is_deleted = 0 AND fk_device_make_id = :makeId`,
      { replacements: { makeId: Number(makeId) }, type: QueryTypes.SELECT }
    ),
  getUsersByRole: (roleId, companyId) =>
    sequelize.query(
      `SELECT CONCAT(u.first_name, ' ', ISNULL(u.last_name, '')) AS Text, CAST(u.id AS VARCHAR(36)) AS Value
       FROM user_master u
       WHERE u.role_id = :roleId AND u.company_id = :companyId AND u.is_deleted = 0 AND u.status = 1`,
      { replacements: { roleId, companyId }, type: QueryTypes.SELECT }
    ),
  getSimProfileDD: async (actor, serviceId) => {
    if (actor.isAdmin) {
      return sequelize.query(
        `SELECT sim_profile_name AS Text, CAST(pk_sim_profile_id AS VARCHAR) AS Value FROM master_sim_profile WHERE ISNULL(Deleted, 0) = 0`,
        { type: QueryTypes.SELECT }
      );
    }
    return sequelize.query(
      `SELECT p.sim_profile_name AS Text, CAST(p.pk_sim_profile_id AS VARCHAR) AS Value
       FROM master_sim_profile p
       INNER JOIN customer_service_mapping c ON p.pk_sim_profile_id = c.fk_sim_profile_id
       WHERE ISNULL(p.Deleted, 0) = 0 AND ISNULL(c.is_deleted, 0) = 0
         AND c.company_id = :companyId AND c.user_id = :userId AND c.fk_service_id = :serviceId`,
      { replacements: { companyId: actor.companyId, userId: actor.userId, serviceId: Number(serviceId || 0) }, type: QueryTypes.SELECT }
    );
  },
  getUserHierarchy: (actor) => getCompanyUserHierarchy(actor.userId, actor.isSuperAdmin ? null : actor.companyId),
};
