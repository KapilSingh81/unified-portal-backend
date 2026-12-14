import { Router } from "express";
import { requireMenuPermission } from "../../middleware/requireMenuPermission.js";
import { portalAuth } from "../../middleware/portalAuth.js";
import * as ctrl from "../../controller/masterController/stateMasterController.js";
import { CityList } from "../../controller/masterController/cityMasterController.js";

const router = Router();
router.use(...portalAuth);

router.get("/StateList", ctrl.StateList);
router.post("/AddState", requireMenuPermission(["/portal/fitment/states", "/portal/master/location-master"], "can_add"), ctrl.AddState);
router.post("/UpdateState", requireMenuPermission(["/portal/fitment/states", "/portal/master/location-master"], "can_edit"), ctrl.UpdateState);
router.post("/CityList", CityList);

export default router;
