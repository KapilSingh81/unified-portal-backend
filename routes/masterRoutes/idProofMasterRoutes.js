import { Router } from "express";
import { portalAuth } from "../../middleware/portalAuth.js";
import * as ctrl from "../../controller/masterController/idProofMasterController.js";

const router = Router();
router.use(...portalAuth);

router.get("/GetIDProofList", ctrl.GetIDProofList);
router.get("/GetIDProofById", ctrl.GetIDProofById);
router.post("/AddIdProof", ctrl.AddIdProof);
router.post("/UpdateIdProof", ctrl.UpdateIdProof);
router.delete("/DeleteIdProof", ctrl.DeleteIdProof);

export default router;
