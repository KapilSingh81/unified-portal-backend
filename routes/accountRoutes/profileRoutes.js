import { Router } from "express";
import { portalAuth } from "../../middleware/portalAuth.js";
import * as ctrl from "../../controller/accountController/profileController.js";

const router = Router();
router.use(...portalAuth);

router.post("/HomeDeviceSummary", ctrl.HomeDeviceSummary);
router.post("/Profile/GetUserProfileList", ctrl.GetUserProfileList);
router.post("/Profile/UpdateUserProfile", ctrl.UpdateUserProfile);
router.post("/Profile/UpdateUserProfileImage", ctrl.UpdateUserProfileImage);
router.post("/Profile/SendEmailOTP", ctrl.SendEmailOTP);
router.post("/Profile/VerifyEmailOTP", ctrl.VerifyEmailOTP);
router.post("/Profile/SendMobileOTP", ctrl.SendMobileOTP);
router.get("/Profile/GetWhiteListingSelf", ctrl.GetWhiteListingSelf);
router.post("/Profile/UpdateWhiteListingSelf", ctrl.UpdateWhiteListingSelf);
router.post("/User/UpdateUserRazorPayData", ctrl.UpdateUserRazorPayData);

export default router;
