import { Router } from "express";
import { portalAuth } from "../../middleware/portalAuth.js";
import * as ctrl from "../../controller/masterController/rtoMasterController.js";

const router = Router();
router.use(...portalAuth);

router.post("/RTOList", ctrl.RTOList);
router.post("/AddRTO", ctrl.AddRTO);
router.post("/UpdateRTO", ctrl.UpdateRTO);

export default router;
