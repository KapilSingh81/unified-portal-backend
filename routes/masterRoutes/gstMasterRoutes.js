import { Router } from "express";
import { portalAuth } from "../../middleware/portalAuth.js";
import * as ctrl from "../../controller/masterController/gstMasterController.js";

const router = Router();
router.use(...portalAuth);

router.get("/GetGSTList", ctrl.GetGSTList);
router.post("/CreateGST", ctrl.CreateGST);
router.post("/UpdateGST", ctrl.UpdateGST);

export default router;
