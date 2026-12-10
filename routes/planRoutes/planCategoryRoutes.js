import { Router } from "express";
import { portalAuth } from "../../middleware/portalAuth.js";
import * as ctrl from "../../controller/planController/planCategoryController.js";

const router = Router();
router.use(...portalAuth);

router.get("/GetPlanCategoryList", ctrl.GetPlanCategoryList);
router.get("/GetPlanCategoryList/:planId", ctrl.GetPlanCategoryList);
router.post("/CreatePlanCategory", ctrl.CreatePlanCategory);
router.post("/UpdatePlanCategory", ctrl.UpdatePlanCategory);
router.post("/DeletePlanCategory", ctrl.DeletePlanCategory);
router.get("/GetPlanCategoryListByIccid/:iccid", ctrl.GetPlanCategoryListByIccid);

export default router;
