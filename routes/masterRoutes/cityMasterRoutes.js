import { Router } from "express";
import { portalAuth } from "../../middleware/portalAuth.js";
import * as ctrl from "../../controller/masterController/cityMasterController.js";

const router = Router();
router.use(...portalAuth);

router.post("/AddCityData", ctrl.AddCityData);
router.post("/UpdateCityData", ctrl.UpdateCityData);

export default router;
