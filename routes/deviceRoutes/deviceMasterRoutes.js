import { Router } from "express";
import { portalAuth } from "../../middleware/portalAuth.js";
import { excelUpload } from "../../utils/portalHelpers.js";
import * as ctrl from "../../controller/deviceController/deviceMasterController.js";

const router = Router();
router.use(...portalAuth);

router.post("/GetDeviceList", ctrl.GetDeviceList);
router.post("/VerifyUploadDeviceData", excelUpload.single("file"), ctrl.VerifyUploadDeviceData);
router.post("/UploadDeviceData", excelUpload.single("file"), ctrl.UploadDeviceData);
router.post("/AddDevice", ctrl.AddDevice);
router.post("/UpdateDevice", ctrl.UpdateDevice);
router.post("/GetDeviceSimStatusList", ctrl.GetDeviceSimStatusList);
router.post("/GetDeviceSimStatusListV2", ctrl.GetDeviceSimStatusListV2);
router.post("/ModifySimInformation", ctrl.ModifySimInformation);
router.post("/GetUserDeviceInventory", ctrl.GetUserDeviceInventory);
router.post("/GetUserDeviceInventoryAll", ctrl.GetUserDeviceInventoryAll);
router.post("/GetDeviceListByUserHierarchy", ctrl.GetDeviceListByUserHierarchy);
router.post("/DeviceTransfer", ctrl.DeviceTransfer);
router.post("/DeleteDevice", ctrl.DeleteDevice);
router.post("/UnlinkDevice", ctrl.UnlinkDevice);
router.post("/UpdateSimProvider", ctrl.UpdateSimProvider);
router.post("/RemoveDeviceData", ctrl.RemoveDeviceData);
router.post("/ValidateUnlinkDevice", ctrl.ValidateUnlinkDevice);
router.post("/ValidateUnlinkDeviceBulk", ctrl.ValidateUnlinkDeviceBulk);
router.post("/UnlinkDeviceBulk", ctrl.UnlinkDeviceBulk);

export default router;
