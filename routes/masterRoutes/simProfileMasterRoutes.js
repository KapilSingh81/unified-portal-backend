import { Router } from "express";
import { portalAuth } from "../../middleware/portalAuth.js";
import * as ctrl from "../../controller/masterController/simProfileMasterController.js";

const router = Router();
router.use(...portalAuth);

router.get("/GetAllSimProfileService", ctrl.GetAllSimProfileService);
router.post("/CreateSimProfileMaster", ctrl.CreateSimProfileMaster);
router.post("/UpdateSimProfileMaster", ctrl.UpdateSimProfileMaster);
router.get("/DeleteSimProfileMaster", ctrl.DeleteSimProfileMaster);
router.get("/:id", ctrl.GetSimProfileById);

export default router;
