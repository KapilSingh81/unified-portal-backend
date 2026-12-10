import { Router } from "express";
import { portalAuth } from "../../middleware/portalAuth.js";
import * as ctrl from "../../controller/masterController/deviceMakeMasterController.js";

const router = Router();
router.use(...portalAuth);

router.get("/getDeviceMakeMasterList", ctrl.getDeviceMakeMasterList);
router.get("/getDeviceMakeMasterById", ctrl.getDeviceMakeMasterById);
router.post("/AddDeviceMakeMaster", ctrl.AddDeviceMakeMaster);
router.post("/UpdateDeviceMakeMaster", ctrl.UpdateDeviceMakeMaster);
router.post("/DeleteDeviceMakeMaster", ctrl.DeleteDeviceMakeMaster);

export default router;
