import { DataTypes } from "sequelize";
import { sequelize } from "../../config/db.config.js";

/**
 * Registration > Add Geo Fence (old SkyITMS table: Stop_Master_Geo_Fence,
 * SP Add_Stop_GeoFence / Search_Stop_Geo_Fence_Polygon).
 * A polygon drawn around one location (stop).
 */
export const route_geofence_master = sequelize.define(
  "route_geofence_master",
  {
    pk_geofence_id: { type: DataTypes.INTEGER, primaryKey: true, autoIncrement: true },
    company_id: { type: DataTypes.UUID, allowNull: false },
    user_id: { type: DataTypes.UUID, allowNull: false },
    /* route_location_master.pk_location_id (old StopId_Location) */
    fk_location_id: { type: DataTypes.INTEGER, allowNull: false },
    geofence_name: { type: DataTypes.STRING(200), allowNull: false },
    /* Centre point of the polygon */
    latitude: { type: DataTypes.FLOAT, allowNull: false },
    longitude: { type: DataTypes.FLOAT, allowNull: false },
    radius: { type: DataTypes.INTEGER, allowNull: true },
    /* Closed polygon "lat lon,lat lon,..." (old Corners) */
    corners: { type: DataTypes.TEXT, allowNull: false },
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
    tableName: "route_geofence_master",
    freezeTableName: true,
    timestamps: false,
    indexes: [
      { name: "IX_route_geofence_master_customer", fields: ["company_id", "user_id", "is_deleted"] },
      { name: "IX_route_geofence_master_location", fields: ["fk_location_id"] },
    ],
  }
);
