import { Router } from "express";
import { portalAuth } from "../../middleware/portalAuth.js";
import * as ctrl from "../../controller/simController/taisysBulkController.js";

const router = Router();
router.use(...portalAuth);

router.post("/GenerateTaisysBulkRequestVerify", ctrl.GenerateTaisysBulkRequestVerify);
router.post("/GenerateTaisysBulkRequest", ctrl.GenerateTaisysBulkRequest);
router.post("/GetTaisysBulkRequestList", ctrl.GetTaisysBulkRequestList);
router.get("/GetTaisysSimStatus/:iccid", ctrl.GetTaisysSimStatus);
router.get("/GetTaisyRequestStatus/:requestNo", ctrl.GetTaisyRequestStatus);

export default router;
