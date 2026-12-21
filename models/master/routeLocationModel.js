import { DataTypes } from "sequelize";
import { sequelize } from "../../config/db.config.js";

/**
 * Stop / location types (old SkyITMS: proc_StopTypeList).
 * company_id NULL = global type visible to every company.
 */
export const route_stop_type_master = sequelize.define(
  "route_stop_type_master",
  {
    pk_stop_type_id: { type: DataTypes.INTEGER, primaryKey: true, autoIncrement: true },
    company_id: { type: DataTypes.UUID, allowNull: true },
    stop_type_name: { type: DataTypes.STRING(100), allowNull: false },
    is_active: { type: DataTypes.BOOLEAN, allowNull: false, defaultValue: true },
    is_deleted: { type: DataTypes.BOOLEAN, allowNull: false, defaultValue: false },
    CreatedBy: { type: DataTypes.UUID, allowNull: true },
    CreatedDate: { type: DataTypes.DATE, allowNull: false, defaultValue: DataTypes.NOW },
    UpdatedBy: DataTypes.UUID,
    UpdatedDate: DataTypes.DATE,
    DeletedBy: DataTypes.UUID,
    DeletedDate: DataTypes.DATE,
  },
  { tableName: "route_stop_type_master", freezeTableName: true, timestamps: false }
);

/**
 * Registration > Add Location (old SkyITMS table: Stop_Master, SP Add_Stop_V2 / Search_Stop_v2).
 * One row = one bus stop / depot / custom point of a customer.
 */
export const route_location_master = sequelize.define(
  "route_location_master",
  {
    pk_location_id: { type: DataTypes.INTEGER, primaryKey: true, autoIncrement: true },
    company_id: { type: DataTypes.UUID, allowNull: false },
    /* Customer (portal user) the location belongs to — replaces old DEPT_ID */
    user_id: { type: DataTypes.UUID, allowNull: false },
    location_no: { type: DataTypes.STRING(30), allowNull: true },
    location_name: { type: DataTypes.STRING(200), allowNull: false },
    location_name_alt: { type: DataTypes.STRING(200), allowNull: true },
    latitude: { type: DataTypes.FLOAT, allowNull: false },
    longitude: { type: DataTypes.FLOAT, allowNull: false },
    fk_stop_type_id: { type: DataTypes.INTEGER, allowNull: false },
    fk_state_id: { type: DataTypes.INTEGER, allowNull: true },
    fk_district_id: { type: DataTypes.INTEGER, allowNull: true },
    /* Polygon "lat lon,lat lon,..." copied from the geo-fence (old Stop_Master.Corners) */
    corners: { type: DataTypes.TEXT, allowNull: true },
    ref_distance: { type: DataTypes.DECIMAL(10, 2), allowNull: true },
    is_google_point: { type: DataTypes.BOOLEAN, allowNull: false, defaultValue: false },
    is_verified: { type: DataTypes.BOOLEAN, allowNull: false, defaultValue: false },
    capture_address: { type: DataTypes.STRING(500), allowNull: true },
    is_active: { type: DataTypes.BOOLEAN, allowNull: false, defaultValue: true },
    is_deleted: { type: DataTypes.BOOLEAN, allowNull: false, defaultValue: false },
    CreatedBy: { type: DataTypes.UUID, allowNull: false },
    CreatedDate: { type: DataTypes.DATE, allowNull: false, defaultValue: DataTypes.NOW },
    UpdatedBy: DataTypes.UUID,
    UpdatedDate: DataTypes.DATE,
    DeletedBy: DataTypes.UUID,
    DeletedDate: DataTypes.DATE,
  },
  {
    tableName: "route_location_master",
    freezeTableName: true,
    timestamps: false,
    indexes: [{ name: "IX_route_location_master_customer", fields: ["company_id", "user_id", "is_deleted"] }],
  }
);
