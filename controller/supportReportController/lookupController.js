import ResponseService from "../../utils/httpService.js";
import * as svc from "../../services/supportReportService/lookupService.js";

const dd = svc.portalCommonDropdowns;

const handle = (fn) => async (req, res) => {
  try {
    return ResponseService.success(res, "Success", await fn(req));
  } catch (err) {
    return ResponseService.error(res, err.message);
  }
};

export const GetCompanyList = handle(() => dd.getCompanyList());
export const GetRoleList = handle((req) => dd.getRoleList(req.query.companyId || req.actor.companyId));
export const GetUserList = handle((req) => dd.getUserList(req.query.companyId || req.actor.companyId));
export const GetUsersByRole = handle((req) => dd.getUsersByRole(req.params.roleId || req.query.roleId, req.query.companyId || req.actor.companyId));
export const GetUserHierarchy = handle((req) => dd.getUserHierarchy(req.actor));

export const GetIdProofTypeList = handle(() => dd.getIdProofTypeList());
export const GetAssetTypeList = handle(() => dd.getAssetTypeList());
export const GetAssetSubTypeList = handle((req) => dd.getAssetSubTypeList(req.query.assetId));
export const GetGeoFenceList = handle(() => dd.getGeoFenceList());
export const GetGeoFenceData = handle((req) => dd.getGeoFenceData(req.query.geoFenceId));
export const GetDeviceList = handle(() => dd.getDeviceList());
export const RequestStatusList = handle(() => dd.getRequestStatusList());
export const GetStateListOnDeviceType = handle(() => dd.getStateListOnDeviceType());
export const GetPlanListBasedOnState = handle((req) => dd.getPlanListBasedOnState(req.body.state_Id));
export const GetPaymentModeList = handle(() => dd.getPaymentModeList());
export const GetPaymentStatusList = handle(() => dd.getPaymentStatusList());
export const GetSupportGroupDDList = handle((req) => dd.getSupportGroupDDList(req.query.companyId || req.actor.companyId));
export const GetComplaintDDList = handle(() => dd.getComplaintDDList());
export const GetServiceDDList = handle(() => dd.getServiceDDList());
export const GetRefTypeDDList = handle(() => dd.getRefTypeDDList());
export const GetPriorityDDList = handle(() => dd.getPriorityDDList());
export const GetSimTypeList = handle(() => dd.getSimTypeList());
export const GetDeviceMakeList = handle(() => dd.getDeviceMakeList());
export const GetDeviceModelListBymakeId = handle((req) => dd.getDeviceModelListByMakeId(req.params.makeId));
export const GetSimProfile = handle((req) => dd.getSimProfileDD(req.actor, req.params.serviceId));
