import { QueryTypes } from "sequelize";
import { sequelize } from "../../config/db.config.js";

/** Common dropdown lookups used across portal forms. */
export const portalCommonDropdowns = {
  getComplaintDDList: () =>
    sequelize.query(`SELECT complaint_name AS Text, CAST(pk_complaint_id AS VARCHAR) AS Value FROM complaint_master WHERE IsDeleted = 0`, {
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
};
