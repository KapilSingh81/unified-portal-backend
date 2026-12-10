import { Router } from "express";
import { portalAuth } from "../../middleware/portalAuth.js";
import * as ctrl from "../../controller/masterController/backendMasterController.js";

const router = Router();
router.use(...portalAuth);

router.get("/BackendList", ctrl.BackendList);
router.post("/AddBackend", ctrl.AddBackend);
router.post("/UpdateBackend", ctrl.UpdateBackend);
router.post("/DeleteBackendData", ctrl.DeleteBackendData);

export default router;
