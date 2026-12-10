import { Router } from "express";
import { portalAuth } from "../../middleware/portalAuth.js";
import * as ctrl from "../../controller/masterController/authorityPlanMasterController.js";

const router = Router();
router.use(...portalAuth);

router.post("/GetAuthorityPlanList", ctrl.GetAuthorityPlanList);
router.post("/AddAuthorityPlanData", ctrl.AddAuthorityPlanData);
router.post("/UpdateAuthorityPlanData", ctrl.UpdateAuthorityPlanData);

export default router;
