import { Router } from "express";
import { portalAuth } from "../../middleware/portalAuth.js";
import * as ctrl from "../../controller/masterController/serviceMasterController.js";

const router = Router();
router.use(...portalAuth);

router.get("/GetDeviceServiceList", ctrl.GetDeviceServiceList);
router.post("/AddDeviceService", ctrl.AddDeviceService);
router.post("/UpdateDeviceService", ctrl.UpdateDeviceService);
router.post("/DeleteDeviceService", ctrl.DeleteDeviceService);

export default router;
