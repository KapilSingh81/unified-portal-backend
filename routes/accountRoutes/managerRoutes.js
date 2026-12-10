import { Router } from "express";
import { portalAuth } from "../../middleware/portalAuth.js";
import * as ctrl from "../../controller/accountController/managerController.js";

const router = Router();
router.use(...portalAuth);

router.post("/ManagerList", ctrl.ManagerList);
router.post("/AddManager", ctrl.AddManager);
router.post("/UpdateManager", ctrl.UpdateManager);

export default router;
