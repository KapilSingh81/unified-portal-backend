import { Router } from "express";
import { portalAuth } from "../../middleware/portalAuth.js";
import * as ctrl from "../../controller/simController/simRequestController.js";

const router = Router();
router.use(...portalAuth);

router.get("/GetSimPlanCategoryList", ctrl.GetSimPlanCategoryList);
router.get("/GetSimPlanSubCategoryList/:category_id", ctrl.GetSimPlanSubCategoryList);
router.get("/GetUserPlanRateList/:category_id/:sub_category_id/:device_type_id/:sim_type_id/:backend_id/:sim_profile_id/:owner_id", ctrl.GetUserPlanRateList);
router.post("/GenerateSimRequest", ctrl.GenerateSimRequest);
router.post("/GenerateSimRequestLocal", ctrl.GenerateSimRequestLocal);
router.get("/GetTaisysSimStatusAsync", ctrl.GetTaisysSimStatusAsync);
router.get("/GetTaisysSimStatusAsync/:req_id", ctrl.GetTaisysSimStatusAsync);
router.get("/UpdateSimDetailsAsync/:deviceIccid", ctrl.UpdateSimDetailsAsync);
router.get("/GetTaisysSimStatusAsyncByScheduler", ctrl.GetTaisysSimStatusAsyncByScheduler);
router.get("/GetTaisysSimStatusAsyncBySchedulerByNewDevice", ctrl.GetTaisysSimStatusAsyncBySchedulerByNewDevice);
router.get("/RejectTaisysSimRequest/:req_id", ctrl.RejectTaisysSimRequest);
router.get("/GetRequestNotificationTab", ctrl.GetRequestNotificationTab);
router.post("/UpdateSimDetailsAsyncBulk", ctrl.UpdateSimDetailsAsyncBulk);
router.post("/UpdateBulkSimDetailsAsync", ctrl.UpdateBulkSimDetailsAsync);

export default router;
