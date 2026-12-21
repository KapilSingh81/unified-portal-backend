import { DataTypes } from "sequelize";
import { sequelize } from "../../config/db.config.js";

/**
 * Registration > Route Fencing (old SkyITMS: ROUTES.Fencing_Data,
 * SP usp_Create_RouteFence / usp_Get_RouteFence_List).
 * Polyline corridor drawn along a route. One live fence per route.
 */
export const route_fencing_master = sequelize.define(
  "route_fencing_master",
  {
    pk_route_fence_id: { type: DataTypes.INTEGER, primaryKey: true, autoIncrement: true },
    company_id: { type: DataTypes.UUID, allowNull: false },
    user_id: { type: DataTypes.UUID, allowNull: false },
    fk_route_id: { type: DataTypes.INTEGER, allowNull: false },
    fence_name: { type: DataTypes.STRING(200), allowNull: true },
    /* Polyline "lat lon,lat lon,..." */
    fencing_data: { type: DataTypes.TEXT, allowNull: false },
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
    tableName: "route_fencing_master",
    freezeTableName: true,
    timestamps: false,
    indexes: [{ name: "IX_route_fencing_master_route", fields: ["fk_route_id", "is_deleted"] }],
  }
);
