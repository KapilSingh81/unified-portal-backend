import { Router } from "express";
import { portalAuth } from "../../middleware/portalAuth.js";
import * as ctrl from "../../controller/deviceController/deviceDataController.js";

const router = Router();
router.use(...portalAuth);

router.post("/UpdateActivationData", ctrl.UpdateActivationData);
router.post("/SimInformationV1", ctrl.SimInformationV1);
router.post("/SimInformationV2", ctrl.SimInformationV2);
router.post("/GetDeviceOrderDataList", ctrl.GetDeviceOrderDataList);
router.post("/GetDeviceOrderSubDataList", ctrl.GetDeviceOrderSubDataList);
router.post("/GetDeviceRawData", ctrl.GetDeviceRawData);
router.post("/DeviceSearch", ctrl.DeviceSearch);

export default router;
