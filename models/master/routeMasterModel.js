import { DataTypes } from "sequelize";
import { sequelize } from "../../config/db.config.js";

/**
 * Registration > Route Master and Mapping Route with Stops (route header).
 * Old SkyITMS table: ROUTES (SP ADD_RouteMaster11-12-2023, GridBindRouteMaster,
 * usp_Create_Routes, usp_Update_Routes).
 */
export const route_master = sequelize.define(
  "route_master",
  {
    pk_route_id: { type: DataTypes.INTEGER, primaryKey: true, autoIncrement: true },
    company_id: { type: DataTypes.UUID, allowNull: false },
    user_id: { type: DataTypes.UUID, allowNull: false },
    route_no: { type: DataTypes.STRING(50), allowNull: false },
    route_name: { type: DataTypes.STRING(200), allowNull: false },
    route_group_no: { type: DataTypes.STRING(50), allowNull: true },
    grade: { type: DataTypes.STRING(50), allowNull: true },
    origin: { type: DataTypes.STRING(200), allowNull: true },
    depot: { type: DataTypes.STRING(200), allowNull: true },
    destination: { type: DataTypes.STRING(200), allowNull: true },
    via: { type: DataTypes.STRING(300), allowNull: true },
    night_halt: { type: DataTypes.STRING(200), allowNull: true },
    origin_to_depot: { type: DataTypes.STRING(300), allowNull: true },
    depot_to_origin: { type: DataTypes.STRING(300), allowNull: true },
    route_color: { type: DataTypes.STRING(50), allowNull: true },
    scheduled_km: { type: DataTypes.DECIMAL(10, 2), allowNull: false, defaultValue: 0 },
    /* Old ROUTES.unit — number of stops in the route mapping */
    no_of_stops: { type: DataTypes.INTEGER, allowNull: false, defaultValue: 0 },
    /* BOTH / UP / DOWN — direction used when stops were mapped */
    direction: { type: DataTypes.STRING(10), allowNull: true },
    round_trip: { type: DataTypes.INTEGER, allowNull: true },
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
    tableName: "route_master",
    freezeTableName: true,
    timestamps: false,
    indexes: [{ name: "IX_route_master_customer_no", fields: ["company_id", "user_id", "route_no"] }],
  }
);

/**
 * Registration > Mapping Route with Stops (stop sequence per direction).
 * Old SkyITMS table: Route_Stop (SP usp_Create_RouteStops, usp_Get_RouteForEdit).
 * direction_sn 1 = UP, 2 = DOWN.
 */
export const route_stop_mapping = sequelize.define(
  "route_stop_mapping",
  {
    pk_route_stop_id: { type: DataTypes.INTEGER, primaryKey: true, autoIncrement: true },
    fk_route_id: { type: DataTypes.INTEGER, allowNull: false },
    fk_location_id: { type: DataTypes.INTEGER, allowNull: false },
    sequence_no: { type: DataTypes.INTEGER, allowNull: false },
    direction: { type: DataTypes.STRING(450), allowNull: false },
    direction_sn: { type: DataTypes.TINYINT, allowNull: false },
    /* Cumulative km from route start (old total_distance) */
    scheduled_km: { type: DataTypes.DECIMAL(10, 2), allowNull: false, defaultValue: 0 },
    stop_time: { type: DataTypes.STRING(20), allowNull: true },
    CreatedBy: { type: DataTypes.UUID, allowNull: false },
    CreatedDate: { type: DataTypes.DATE, allowNull: false, defaultValue: DataTypes.NOW },
  },
  {
    tableName: "route_stop_mapping",
    freezeTableName: true,
    timestamps: false,
    indexes: [{ name: "IX_route_stop_mapping_route", fields: ["fk_route_id", "direction_sn", "sequence_no"] }],
  }
);
