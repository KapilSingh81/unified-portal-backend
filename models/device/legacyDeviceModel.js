import { DataTypes } from "sequelize";
import { sequelize } from "../../config/db.config.js";

const opts = (tableName) => ({ tableName, freezeTableName: true, timestamps: false });

export const Device_Master = sequelize.define(
  "Device_Master",
  {
    ID: { type: DataTypes.BIGINT, primaryKey: true, autoIncrement: true },
    STATUS: { type: DataTypes.INTEGER, allowNull: false },
    REGISTERED_ON: { type: DataTypes.DATE, allowNull: false },
    REGISERED_BY: { type: DataTypes.BIGINT, allowNull: false },
    UPDATE_BY: { type: DataTypes.BIGINT, allowNull: true },
    UPDATE_ON: { type: DataTypes.DATE, allowNull: true },
    DEPT_ID: { type: DataTypes.BIGINT, allowNull: false },
    IMEI: { type: DataTypes.STRING(100), allowNull: true },
    DEVICE_ID: { type: DataTypes.STRING(100), allowNull: false },
    DEVICE_VENDOR: { type: DataTypes.STRING(100), allowNull: true },
    DEVICE_MODEL: { type: DataTypes.STRING(100), allowNull: true },
    SIM_VENDOR: { type: DataTypes.STRING(100), allowNull: true },
    MOBILE_NO: { type: DataTypes.STRING(50), allowNull: false },
    SIM_NO: { type: DataTypes.STRING(100), allowNull: true },
    ASSET_ID: { type: DataTypes.INTEGER, allowNull: false },
    ASSET_SUB_ID: { type: DataTypes.INTEGER, allowNull: true },
    ASSET_VENDOR: { type: DataTypes.STRING(100), allowNull: true },
    ASSET_MODEL: { type: DataTypes.STRING(100), allowNull: true },
    ASSET_NO: { type: DataTypes.STRING(100), allowNull: false },
    ASSET_ID_1: { type: DataTypes.STRING(100), allowNull: true },
    ASSET_ID_2: { type: DataTypes.STRING(100), allowNull: true },
    CONTACT_NO: { type: DataTypes.STRING(50), allowNull: true },
    SPEED_CORRECTION: { type: DataTypes.DECIMAL(18, 2), allowNull: false },
    GMT_HOUR: { type: DataTypes.INTEGER, allowNull: false },
    GMT_MNT: { type: DataTypes.INTEGER, allowNull: false },
    IP: { type: DataTypes.STRING(100), allowNull: false },
    PORT: { type: DataTypes.INTEGER, allowNull: false },
    GPRS_INTERVAL: { type: DataTypes.INTEGER, allowNull: false },
    OVER_SPEED_LIMIT: { type: DataTypes.INTEGER, allowNull: false },
    DEMO_STATUS: { type: DataTypes.INTEGER, allowNull: true },
    DEMO_VEHICLE_NO: { type: DataTypes.STRING(100), allowNull: true },
    DEPO_ID: { type: DataTypes.INTEGER, allowNull: true },
    Default_Password: { type: DataTypes.STRING(100), allowNull: true },
    Current_Password: { type: DataTypes.STRING(100), allowNull: true },
    Sos_No_1: { type: DataTypes.STRING(50), allowNull: true },
    Sos_No_2: { type: DataTypes.STRING(50), allowNull: true },
    Sos_No_3: { type: DataTypes.STRING(50), allowNull: true },
    APN: { type: DataTypes.STRING(100), allowNull: true },
    APN_ID: { type: DataTypes.STRING(100), allowNull: true },
    APN_PWD: { type: DataTypes.STRING(100), allowNull: true },
    AV_TYPE: { type: DataTypes.STRING(100), allowNull: true },
    Distance_Correction: { type: DataTypes.DECIMAL(18, 2), allowNull: true },
    DESTINATION: { type: DataTypes.STRING(255), allowNull: true },
    Stoppage_Correction: { type: DataTypes.DECIMAL(18, 2), allowNull: true },
    ConsentNotRequired: { type: DataTypes.INTEGER, allowNull: true },
  },
  opts("Device_Master")
);

export const AssetTypes = sequelize.define(
  "AssetTypes",
  {
    AssetId: { type: DataTypes.INTEGER, primaryKey: true, autoIncrement: true },
    AssetName: { type: DataTypes.STRING(255), allowNull: false },
    AssetCode: { type: DataTypes.STRING(50), allowNull: true },
  },
  opts("AssetTypes")
);

export const AssetSubTypes = sequelize.define(
  "AssetSubTypes",
  {
    AssetSubId: { type: DataTypes.BIGINT, primaryKey: true, autoIncrement: true },
    AssetSubName: { type: DataTypes.STRING(255), allowNull: false },
    AssetSubCode: { type: DataTypes.STRING(50), allowNull: true },
    AssetId: { type: DataTypes.INTEGER, allowNull: false },
  },
  opts("AssetSubTypes")
);

export const GeoFenceArea = sequelize.define(
  "GeoFenceArea",
  {
    StopId: { type: DataTypes.BIGINT, primaryKey: true, autoIncrement: true },
    StopNo: { type: DataTypes.STRING(100), allowNull: false },
    StopName: { type: DataTypes.STRING(255), allowNull: false },
    Lat: { type: DataTypes.DOUBLE, allowNull: false },
    Lon: { type: DataTypes.DOUBLE, allowNull: false },
    UserId: { type: DataTypes.INTEGER, allowNull: false },
    DeptId: { type: DataTypes.INTEGER, allowNull: false },
    GeoStatus: { type: DataTypes.INTEGER, allowNull: false },
    Radius: { type: DataTypes.BIGINT, allowNull: false },
    Corners: { type: DataTypes.STRING(4000), allowNull: false },
    StopIdLoc: { type: DataTypes.BIGINT, allowNull: false },
  },
  opts("GeoFenceArea")
);

export const CURRENT_GPS_DATA = sequelize.define(
  "CURRENT_GPS_DATA",
  {
    ID: { type: DataTypes.BIGINT, primaryKey: true },
    TimeRecorded_Alert: { type: DataTypes.DATE, allowNull: true },
    TimeRecorded: { type: DataTypes.DATE, allowNull: false },
    TimeRecorded_OLD: { type: DataTypes.DATE, allowNull: true },
    TimeRecorded_OLD_Updated: { type: DataTypes.DATE, allowNull: true },
    LAT: { type: DataTypes.DECIMAL(18, 6), allowNull: false },
    LON: { type: DataTypes.DECIMAL(18, 6), allowNull: false },
    STATE: { type: DataTypes.STRING(50), allowNull: false },
    SPEED: { type: DataTypes.DECIMAL(18, 2), allowNull: false },
    PLACE: { type: DataTypes.STRING(500), allowNull: true },
    DISTANCE: { type: DataTypes.DOUBLE, allowNull: true },
    DISTANCE_PLACE_ID: { type: DataTypes.DECIMAL(18, 2), allowNull: true },
    GEO_DIRECTION: { type: DataTypes.DECIMAL(18, 2), allowNull: false },
    CURRENT_ROUTE: { type: DataTypes.INTEGER, allowNull: true },
    CURRENT_STOP: { type: DataTypes.INTEGER, allowNull: true },
    STOP_SEQUENCE: { type: DataTypes.INTEGER, allowNull: true },
    ROUTE_DIRECTION: { type: DataTypes.INTEGER, allowNull: true },
    ALERT_1: { type: DataTypes.STRING(255), allowNull: true },
    ALERT_2: { type: DataTypes.STRING(255), allowNull: true },
    ALERT_3: { type: DataTypes.STRING(255), allowNull: true },
    Status: { type: DataTypes.INTEGER, allowNull: true },
    JOB_CLOSE_AT: { type: DataTypes.DATE, allowNull: true },
    AGENT_ID: { type: DataTypes.BIGINT, allowNull: true },
    IMAGE_ID: { type: DataTypes.STRING(255), allowNull: true },
    IMAGE_TIME: { type: DataTypes.DATE, allowNull: true },
    IO_1: { type: DataTypes.STRING(50), allowNull: true },
    IO_2: { type: DataTypes.STRING(50), allowNull: true },
    IO_3: { type: DataTypes.STRING(50), allowNull: true },
    ODOMETER: { type: DataTypes.DECIMAL(18, 2), allowNull: false },
  },
  opts("CURRENT_GPS_DATA")
);
