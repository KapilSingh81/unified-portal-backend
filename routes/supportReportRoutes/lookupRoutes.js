import { Router } from "express";
import { portalAuth } from "../../middleware/portalAuth.js";
import * as ctrl from "../../controller/supportReportController/lookupController.js";

const router = Router();
router.use(...portalAuth);

router.get("/Common/GetCompanyList", ctrl.GetCompanyList);
router.get("/Common/GetRoleList", ctrl.GetRoleList);
router.get("/Common/GetUserList", ctrl.GetUserList);
router.get("/Common/GetUsersByRole/:roleId", ctrl.GetUsersByRole);
router.get("/Common/GetUserHierarchy", ctrl.GetUserHierarchy);

router.get("/Common/GetIdProofTypeList", ctrl.GetIdProofTypeList);
router.get("/Common/GetAssetTypeList", ctrl.GetAssetTypeList);
router.get("/Common/GetAssetSubTypeList", ctrl.GetAssetSubTypeList);
router.get("/Common/GetGeoFenceList", ctrl.GetGeoFenceList);
router.get("/Common/GetGeoFenceData", ctrl.GetGeoFenceData);
router.get("/Common/GetDeviceList", ctrl.GetDeviceList);
router.get("/Common/RequestStatusList", ctrl.RequestStatusList);
router.get("/Common/GetStateListOnDeviceType", ctrl.GetStateListOnDeviceType);
router.post("/Common/GetPlanListBasedOnState", ctrl.GetPlanListBasedOnState);
router.get("/Common/GetPaymentModeList", ctrl.GetPaymentModeList);
router.get("/Common/GetPaymentStatusList", ctrl.GetPaymentStatusList);
router.get("/Common/GetSupportGroupList", ctrl.GetSupportGroupDDList);
router.get("/Common/GetComplaintDDList", ctrl.GetComplaintDDList);
router.get("/Common/GetServiceDDList", ctrl.GetServiceDDList);
router.get("/Common/GetRefTypeDDList", ctrl.GetRefTypeDDList);
router.get("/Common/GetPriorityDDList", ctrl.GetPriorityDDList);
router.get("/Common/GetSimTypeList", ctrl.GetSimTypeList);
router.get("/Common/GetDeviceMakeList", ctrl.GetDeviceMakeList);
router.get("/Common/GetDeviceModelListBymakeId/:makeId", ctrl.GetDeviceModelListBymakeId);
router.get("/Common/GetSimProfile", ctrl.GetSimProfile);
router.get("/Common/GetSimProfile/:serviceId", ctrl.GetSimProfile);

export default router;
