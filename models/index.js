// Saare models + relations ek jagah. server.js isko import karta hai taaki sync() se sab tables ban jaayein.
import { companyModel } from "./companyModel.js";
import { moduleModel } from "./moudleModel.js";
import { menuModel } from "./menuMasterModel.js";
import { roleModel } from "./roleModel.js";
import { userModel } from "./userModel.js";
import { parentUserMappingModel } from "./parentUserMappingModel.js";
import { roleMenuMappingModel } from "./roleMenuMappingModel.js";
import { rolePermissionMappingModel } from "./rolePermissionMappingModel.js";
import { allLogModel } from "./allLogModel.js";
import { userFcmTokenModel } from "./userFcmTokenModel.js";
import { userLoginSessionModel } from "./userLoginSessionModel.js";
import "./alertSettingModel.js";
import { route_stop_type_master, route_location_master } from "./master/routeLocationModel.js";
import { route_geofence_master } from "./master/routeGeoFenceModel.js";
import { route_master, route_stop_mapping } from "./master/routeMasterModel.js";
import { route_fencing_master } from "./master/routeFencingModel.js";

// MSSQL: multiple cascade paths error se bachne ke liye sab FK NO ACTION.
const rel = (foreignKey, as) => ({ foreignKey, as, onDelete: "NO ACTION", onUpdate: "NO ACTION" });

// Company 1 -> * Role / UserMaster
companyModel.hasMany(roleModel, rel("company_id", "roles"));
roleModel.belongsTo(companyModel, rel("company_id", "company"));

companyModel.hasMany(userModel, rel("company_id", "users"));
userModel.belongsTo(companyModel, rel("company_id", "company"));

// Role 1 -> * UserMaster
roleModel.hasMany(userModel, rel("role_id", "users"));
userModel.belongsTo(roleModel, rel("role_id", "role"));

// UserMaster <-> ParentUserMapping (parent / child)
userModel.hasMany(parentUserMappingModel, rel("parent_user_id", "childMappings"));
parentUserMappingModel.belongsTo(userModel, rel("parent_user_id", "parent"));
userModel.hasMany(parentUserMappingModel, rel("child_user_id", "parentMappings"));
parentUserMappingModel.belongsTo(userModel, rel("child_user_id", "child"));

// UserMaster 1 -> * AllLog (actor)
userModel.hasMany(allLogModel, rel("user_id", "logs"));
allLogModel.belongsTo(userModel, rel("user_id", "actor"));

// UserMaster 1 -> * FCM token (no FK in the DB, same as revoked_token)
userFcmTokenModel.belongsTo(userModel, { foreignKey: "user_id", as: "user", constraints: false });

// Role / Menu -> RoleMenuMapping
roleModel.hasMany(roleMenuMappingModel, rel("role_id", "menuMappings"));
roleMenuMappingModel.belongsTo(roleModel, rel("role_id", "role"));
menuModel.hasMany(roleMenuMappingModel, rel("menu_id", "roleMappings"));
roleMenuMappingModel.belongsTo(menuModel, rel("menu_id", "menu"));

// Role / Menu -> RolePermissionMapping (can_view / can_edit / can_delete)
roleModel.hasMany(rolePermissionMappingModel, rel("role_id", "permissionMappings"));
rolePermissionMappingModel.belongsTo(roleModel, rel("role_id", "role"));
menuModel.hasMany(rolePermissionMappingModel, rel("menu_id", "rolePermissions"));
rolePermissionMappingModel.belongsTo(menuModel, rel("menu_id", "menu"));

// Registration > Route masters (location, geo-fence, route, stop mapping, route fencing)
route_stop_type_master.hasMany(route_location_master, rel("fk_stop_type_id", "locations"));
route_location_master.belongsTo(route_stop_type_master, rel("fk_stop_type_id", "stopType"));
route_location_master.hasMany(route_geofence_master, rel("fk_location_id", "geoFences"));
route_geofence_master.belongsTo(route_location_master, rel("fk_location_id", "location"));
route_master.hasMany(route_stop_mapping, rel("fk_route_id", "stops"));
route_stop_mapping.belongsTo(route_master, rel("fk_route_id", "route"));
route_location_master.hasMany(route_stop_mapping, rel("fk_location_id", "routeStops"));
route_stop_mapping.belongsTo(route_location_master, rel("fk_location_id", "location"));
route_master.hasMany(route_fencing_master, rel("fk_route_id", "fences"));
route_fencing_master.belongsTo(route_master, rel("fk_route_id", "route"));

export {
    companyModel,
    moduleModel,
    menuModel,
    roleModel,
    userModel,
    parentUserMappingModel,
    roleMenuMappingModel,
    rolePermissionMappingModel,
    allLogModel,
    userFcmTokenModel,
    userLoginSessionModel,
};

export * from "./account/userProfileModel.js";
export * from "./account/managerModel.js";
export * from "./account/customerServiceMappingModel.js";

export * from "./master/stateModel.js";
export * from "./master/districtModel.js";
export * from "./master/rtoModel.js";
export * from "./master/gstModel.js";
export * from "./master/idProofModel.js";
export * from "./master/authorityModel.js";
export * from "./master/backendModel.js";
export * from "./master/branchModel.js";
export * from "./master/productModel.js";
export * from "./master/serviceModel.js";
export * from "./master/deviceCategoryModel.js";
export * from "./master/deviceMakeModel.js";
export * from "./master/planMasterModel.js";
export * from "./master/customerPlanModel.js";
export * from "./master/simProfileMasterModel.js";
export * from "./master/lookupMasterModel.js";
export * from "./master/vehicleMasterModel.js";
export * from "./master/vahanRcLookupModel.js";
export * from "./master/routeLocationModel.js";
export * from "./master/routeGeoFenceModel.js";
export * from "./master/routeMasterModel.js";
export * from "./master/routeFencingModel.js";

export * from "./device/portalDeviceModel.js";
export * from "./device/deviceUploadModel.js";
export * from "./device/custDeviceModel.js";
export * from "./device/deviceRawDataModel.js";
export * from "./device/legacyDeviceModel.js";

export * from "./sim/simMasterModel.js";
export * from "./sim/simActivationModel.js";
export * from "./sim/taisysWhitelistModel.js";
export * from "./sim/taisysBulkModel.js";
export * from "./sim/sensoriseModel.js";
export * from "./sim/simApiLogModel.js";

export * from "./order/activationRequestModel.js";
export * from "./order/orderHeaderLineModel.js";
export * from "./order/userRequestModel.js";
export * from "./order/deviceServiceRequestModel.js";

export * from "./billing/walletModel.js";
export * from "./billing/accountModel.js";
export * from "./billing/paymentGatewayModel.js";
export * from "./billing/customerPaymentModel.js";
export * from "./billing/invoiceModel.js";
export * from "./billing/shippingAddressModel.js";
export * from "./billing/userRazorLogModel.js";

export * from "./support/complaintMasterModel.js";
export * from "./support/userComplaintModel.js";
export * from "./userOtpModel.js";
