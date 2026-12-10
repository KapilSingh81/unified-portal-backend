import { Router } from "express";
import { portalAuth } from "../../middleware/portalAuth.js";
import * as ctrl from "../../controller/masterController/branchMasterController.js";

const router = Router();
router.use(...portalAuth);

router.get("/", ctrl.GetAllBranches);
router.get("/:id", ctrl.GetBranchById);
router.post("/", ctrl.AddBranch);
router.put("/", ctrl.UpdateBranch);
router.delete("/:id", ctrl.DeleteBranch);

export default router;
