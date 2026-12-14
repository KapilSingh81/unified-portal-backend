import { Router } from "express";
import { requireMenuPermission } from "../../middleware/requireMenuPermission.js";
import { portalAuth } from "../../middleware/portalAuth.js";
import * as ctrl from "../../controller/masterController/cityMasterController.js";

const router = Router();
router.use(...portalAuth);

router.post("/AddCityData", requireMenuPermission(["/portal/fitment/cities", "/portal/master/location-master"], "can_add"), ctrl.AddCityData);
router.post("/UpdateCityData", requireMenuPermission(["/portal/fitment/cities", "/portal/master/location-master"], "can_edit"), ctrl.UpdateCityData);

export default router;
