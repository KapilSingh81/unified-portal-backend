import { Router } from "express";
import { requireMenuPermission } from "../../middleware/requireMenuPermission.js";
import { portalAuth } from "../../middleware/portalAuth.js";
import * as controller from "../../controller/fitmentController/fitmentController.js";

const router = Router();
router.use(...portalAuth);
const requireFitment = (flag) => requireMenuPermission(["/portal/fitment/records"], flag, "Fitment Section");
router.post("/List", requireFitment(), controller.ListFitments);
router.post("/LookupDevice", requireFitment("can_add"), controller.LookupDevice);
router.post("/Save", requireFitment("can_add"), controller.SaveFitment);
router.post("/Export", requireFitment(), controller.ExportFitments);
router.post("/Update", requireFitment("can_edit"), controller.changeFitment("edit"));
router.post("/UpdateMis", requireFitment("can_edit"), controller.changeFitment("mis"));
router.post("/UpdateSim", requireFitment("can_edit"), controller.changeFitment("sim"));
router.post("/UpdateStatus", requireFitment("can_edit"), controller.changeFitment("status"));
router.post("/UploadCertificate", requireFitment("can_edit"), controller.changeFitment("certificate"));
router.post("/Delete", requireFitment("can_delete"), controller.changeFitment("delete"));
export default router;
