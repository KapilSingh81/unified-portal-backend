import { Router } from "express";
import { portalAuth } from "../../middleware/portalAuth.js";
import * as ctrl from "../../controller/deviceController/deviceActivationController.js";

const router = Router();
router.use(...portalAuth);

router.get("/GetRegistrationTypeList", ctrl.GetRegistrationTypeList);
router.post("/AddActivationInfo", ctrl.AddActivationInfo);
router.post("/GetActivationInfo", ctrl.GetActivationInfo);
router.post("/ActivationRequestList", ctrl.ActivationRequestList);
router.post("/UpdateMisDetail", ctrl.UpdateMisDetail);
router.post("/UploadVehicleCertificate", ctrl.UploadVehicleCertificate);
router.post("/UpdateSimDetail", ctrl.UpdateSimDetail);
router.post("/UpdateArRequestStatus", ctrl.UpdateArRequestStatus);
router.post("/DeleteArRequest", ctrl.DeleteArRequest);

export default router;
