import { Router } from "express";
import { portalAuth } from "../../middleware/portalAuth.js";
import * as ctrl from "../../controller/orderBillingController/billingController.js";

const router = Router();
router.use(...portalAuth);

router.post("/GenerateInvoice", ctrl.GenerateInvoice);
router.post("/ItemIssue", ctrl.ItemIssue);

export default router;
