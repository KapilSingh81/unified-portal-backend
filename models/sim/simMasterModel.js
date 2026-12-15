import { DataTypes } from "sequelize";
import { sequelize } from "../../config/db.config.js";

const opts = (tableName) => ({ tableName, freezeTableName: true, timestamps: false });

export const sim_master = sequelize.define(
  "sim_master",
  {
    sim_id: { type: DataTypes.BIGINT, primaryKey: true, autoIncrement: true },
    fk_product_id: { type: DataTypes.INTEGER, allowNull: true },
    iccid: { type: DataTypes.STRING(100), allowNull: false },
    first_imsi: { type: DataTypes.STRING(100), allowNull: true },
    first_sim: { type: DataTypes.STRING(100), allowNull: true },
    first_tsp: { type: DataTypes.STRING(100), allowNull: true },
    first_status: { type: DataTypes.STRING(100), allowNull: true },
    second_imsi: { type: DataTypes.STRING(100), allowNull: true },
    second_sim: { type: DataTypes.STRING(100), allowNull: true },
    second_tsp: { type: DataTypes.STRING(100), allowNull: true },
    second_status: { type: DataTypes.STRING(100), allowNull: true },
    card_state: { type: DataTypes.STRING(100), allowNull: true },
    card_status: { type: DataTypes.STRING(100), allowNull: true },
    alloted_date: { type: DataTypes.DATE, allowNull: true },
    activated_date: { type: DataTypes.DATE, allowNull: true },
    valid_till_date: { type: DataTypes.DATE, allowNull: true },
    created_date: { type: DataTypes.DATE, allowNull: true },
    last_updated_date: { type: DataTypes.DATE, allowNull: true },
    fk_integrator_code: { type: DataTypes.INTEGER, allowNull: true },
    ticket_id: { type: DataTypes.STRING(100), allowNull: true },
    ticket_status: { type: DataTypes.STRING(100), allowNull: true },
    ticket_action: { type: DataTypes.STRING(100), allowNull: true },
    is_updated: { type: DataTypes.BOOLEAN, allowNull: false, defaultValue: false },
    filter_key: { type: DataTypes.STRING(100), allowNull: true },
    in_days: { type: DataTypes.INTEGER, allowNull: true },
    sim_plan: { type: DataTypes.STRING(255), allowNull: true },
    singleDualStatus: { type: DataTypes.STRING(50), allowNull: true },
    fallBackIccid: { type: DataTypes.STRING(100), allowNull: true },
    apiResponseCode: { type: DataTypes.STRING(100), allowNull: true },
    apiResponseMsg: { type: DataTypes.STRING(500), allowNull: true },
    ticket_validity: { type: DataTypes.DECIMAL(18, 2), allowNull: true },
    fk_backend_id: { type: DataTypes.INTEGER, allowNull: true },
    fk_request_no: { type: DataTypes.UUID, allowNull: true },
  },
  opts("sim_master")
);

export const sim_profile_config = sequelize.define(
  "sim_profile_config",
  {
    pk_sim_profile_id: { type: DataTypes.INTEGER, primaryKey: true, autoIncrement: true },
    company_id: { type: DataTypes.UUID, allowNull: true },
    user_id: { type: DataTypes.UUID, allowNull: true },
    first_tsp: { type: DataTypes.STRING(100), allowNull: false },
    second_tsp: { type: DataTypes.STRING(100), allowNull: false },
    sim_plan: { type: DataTypes.STRING(255), allowNull: false },
    last_update_date: { type: DataTypes.DATE, allowNull: false },
    last_updated_by: { type: DataTypes.UUID, allowNull: false },
    sim_profile: { type: DataTypes.STRING(255), allowNull: false },
  },
  opts("sim_profile_config")
);

export const sim_integrator_master = sequelize.define(
  "sim_integrator_master",
  {
    integrator_code: { type: DataTypes.INTEGER, primaryKey: true, autoIncrement: true },
    integrator_name: { type: DataTypes.STRING(255), allowNull: true },
  },
  opts("sim_integrator_master")
);
