import { Router } from "express";
import { portalAuth } from "../../middleware/portalAuth.js";
import * as ctrl from "../../controller/masterController/deviceCategoryMasterController.js";

const router = Router();
router.use(...portalAuth);

router.get("/GetDeviceCategoryList", ctrl.GetDeviceCategoryList);
router.post("/AddDeviceCategoryData", ctrl.AddDeviceCategoryData);
router.post("/UpdateDeviceCategoryData", ctrl.UpdateDeviceCategoryData);

export default router;
