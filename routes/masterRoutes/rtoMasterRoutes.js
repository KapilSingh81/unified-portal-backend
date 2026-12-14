import { Router } from "express";
import { requireMenuPermission } from "../../middleware/requireMenuPermission.js";
import { portalAuth } from "../../middleware/portalAuth.js";
import * as ctrl from "../../controller/masterController/rtoMasterController.js";

const router = Router();
router.use(...portalAuth);

router.post("/RTOList", ctrl.RTOList);
router.post("/AddRTO", requireMenuPermission(["/portal/fitment/rtos", "/portal/master/location-master"], "can_add"), ctrl.AddRTO);
router.post("/UpdateRTO", requireMenuPermission(["/portal/fitment/rtos", "/portal/master/location-master"], "can_edit"), ctrl.UpdateRTO);

export default router;
