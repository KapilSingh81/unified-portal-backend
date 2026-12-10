import { Router } from "express";
import { portalAuth } from "../../middleware/portalAuth.js";
import * as ctrl from "../../controller/planController/planSubCategoryController.js";

const router = Router();
router.use(...portalAuth);

router.get("/GetPlanSubCategoryList", ctrl.GetPlanSubCategoryList);
router.get("/GetPlanSubCategoryList/:categoryId/:subcategoryId", ctrl.GetPlanSubCategoryList);
router.post("/CreatePlanSubCategory", ctrl.CreatePlanSubCategory);
router.post("/UpdatePlanSubCategory", ctrl.UpdatePlanSubCategory);
router.post("/DeletePlanSubCategory", ctrl.DeletePlanSubCategory);

export default router;
