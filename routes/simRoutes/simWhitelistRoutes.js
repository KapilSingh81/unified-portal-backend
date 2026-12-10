import { Router } from "express";
import { portalAuth } from "../../middleware/portalAuth.js";
import * as ctrl from "../../controller/simController/simWhitelistController.js";

const router = Router();
router.use(...portalAuth);

router.post("/GenerateSimWhiteRequest", ctrl.GenerateSimWhiteRequest);
router.post("/PostSimWhiteRequest", ctrl.PostSimWhiteRequest);
router.post("/GetSimWhiteRequest", ctrl.GetSimWhiteRequest);
router.get("/RejectRequest", ctrl.RejectRequest);
router.get("/GetWhiteListCustomerProfile", ctrl.GetWhiteListCustomerProfile);
router.post("/UpdateWhiteListing", ctrl.UpdateWhiteListing);
router.post("/GetSimWhiteRequestParent", ctrl.GetSimWhiteRequestParent);
router.post("/GetSimWhiteRequestChild", ctrl.GetSimWhiteRequestChild);
router.post("/GetSimWhiteRequestChildV2", ctrl.GetSimWhiteRequestChildV2);

export default router;
