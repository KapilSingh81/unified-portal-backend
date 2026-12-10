import { Router } from "express";
import { portalAuth } from "../../middleware/portalAuth.js";
import * as ctrl from "../../controller/masterController/complaintMasterController.js";

const router = Router();
router.use(...portalAuth);

router.get("/GetDeviceComplaintList", ctrl.GetDeviceComplaintList);
router.post("/AddDeviceComplaint", ctrl.AddDeviceComplaint);
router.post("/UpdateDeviceComplaint", ctrl.UpdateDeviceComplaint);
router.post("/DeleteDeviceComplaint", ctrl.DeleteDeviceComplaint);

export default router;
