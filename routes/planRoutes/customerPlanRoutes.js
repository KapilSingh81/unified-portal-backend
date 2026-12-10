import { Router } from "express";
import { portalAuth } from "../../middleware/portalAuth.js";
import * as ctrl from "../../controller/planController/customerPlanController.js";

const router = Router();
router.use(...portalAuth);

router.post("/CustomerPlanCreate", ctrl.CustomerPlanCreate);
router.post("/CustomerPlanUpdate", ctrl.CustomerPlanUpdate);
router.post("/CustomerPlanDelete", ctrl.CustomerPlanDelete);
router.get("/CustomerPlanList/:custId", ctrl.CustomerPlanList);
router.get("/SetDefaultCustomerPlan/:custId", ctrl.SetDefaultCustomerPlan);

export default router;
