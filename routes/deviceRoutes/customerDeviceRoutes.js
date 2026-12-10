import { Router } from "express";
import { portalAuth } from "../../middleware/portalAuth.js";
import * as ctrl from "../../controller/deviceController/customerDeviceController.js";

const router = Router();
router.use(...portalAuth);

router.get("/GetDeviceDetail/:imei", ctrl.GetDeviceDetail);
router.get("/GetDeviceDetailV2/:imei", ctrl.GetDeviceDetailV2);

export default router;
