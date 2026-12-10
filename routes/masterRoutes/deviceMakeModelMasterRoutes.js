import { Router } from "express";
import { portalAuth } from "../../middleware/portalAuth.js";
import * as ctrl from "../../controller/masterController/deviceMakeModelMasterController.js";

const router = Router();
router.use(...portalAuth);

router.get("/GetDeviceMakeModelMasterList", ctrl.GetDeviceMakeModelMasterList);
router.get("/GetDeviceMakeModelMasterById", ctrl.GetDeviceMakeModelMasterById);
router.get("/GetDeviceMakeModelListByMakeId", ctrl.GetDeviceMakeModelListByMakeId);
router.post("/AddDeviceMakeModelMaster", ctrl.AddDeviceMakeModelMaster);
router.post("/UpdateDeviceMakeModelMaster", ctrl.UpdateDeviceMakeModelMaster);
router.post("/DeleteDeviceMakeModelMaster", ctrl.DeleteDeviceMakeModelMaster);

export default router;
