import { Router } from "express";
import { portalAuth } from "../../middleware/portalAuth.js";
import { excelUpload } from "../../utils/portalHelpers.js";
import * as ctrl from "../../controller/simController/simUploadController.js";

const router = Router();
router.use(...portalAuth);

router.post("/UploadSimData", excelUpload.single("file"), ctrl.UploadSimData);

export default router;
