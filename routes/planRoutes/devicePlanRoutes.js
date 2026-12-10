import { Router } from "express";
import { portalAuth } from "../../middleware/portalAuth.js";
import * as ctrl from "../../controller/planController/devicePlanController.js";

const router = Router();
router.use(...portalAuth);

router.post("/CreateDevicePlan", ctrl.CreateDevicePlan);
router.get("/GetCustomerPlans", ctrl.GetCustomerPlans);
router.put("/UpdateCustomerPlan", ctrl.UpdateCustomerPlan);
router.delete("/DeleteCustomerPlan", ctrl.DeleteCustomerPlan);
router.get("/GetCustomerPlanById/:planId", ctrl.GetCustomerPlanById);

export default router;
