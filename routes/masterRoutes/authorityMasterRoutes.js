import { Router } from "express";
import { portalAuth } from "../../middleware/portalAuth.js";
import * as ctrl from "../../controller/masterController/authorityMasterController.js";

const router = Router();
router.use(...portalAuth);

router.get("/GetAuthorityList", ctrl.GetAuthorityList);
router.post("/AddAuthorityData", ctrl.AddAuthorityData);
router.post("/UpdateAuthorityData", ctrl.UpdateAuthorityData);

export default router;
