import { Router } from "express";
import { portalAuth } from "../../middleware/portalAuth.js";
import * as ctrl from "../../controller/masterController/deviceSubCategoryMasterController.js";

const router = Router();
router.use(...portalAuth);

router.post("/GetDeviceSubCategoryList", ctrl.GetDeviceSubCategoryList);
router.post("/AddDeviceSubCategoryData", ctrl.AddDeviceSubCategoryData);
router.post("/UpdateDeviceSubCategoryData", ctrl.UpdateDeviceSubCategoryData);

export default router;
