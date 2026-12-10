import { Router } from "express";
import { portalAuth } from "../../middleware/portalAuth.js";
import * as ctrl from "../../controller/masterController/stateMasterController.js";
import { CityList } from "../../controller/masterController/cityMasterController.js";

const router = Router();
router.use(...portalAuth);

router.get("/StateList", ctrl.StateList);
router.post("/AddState", ctrl.AddState);
router.post("/UpdateState", ctrl.UpdateState);
router.post("/CityList", CityList);

export default router;
