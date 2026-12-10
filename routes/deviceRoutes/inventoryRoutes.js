import { Router } from "express";
import { portalAuth } from "../../middleware/portalAuth.js";
import { excelUpload } from "../../utils/portalHelpers.js";
import * as ctrl from "../../controller/deviceController/inventoryController.js";

const router = Router();
router.use(...portalAuth);

router.post("/InventoryDashboard", ctrl.InventoryDashboard);
router.post("/TransferInventory", ctrl.TransferInventory);
router.post("/TransferInventoryByList/:toUserId", ctrl.TransferInventoryByList);
router.post("/TransferInventoryByList/:fromUserId/:toUserId", ctrl.TransferInventoryByList);
router.get("/GetSimStatusDashboard", ctrl.GetSimStatusDashboard);
router.post("/SimInventoryDashboard", ctrl.SimInventoryDashboard);
router.post("/BulkTransferValidate", ctrl.BulkTransferValidate);
router.post("/BulkTransferExecute", ctrl.BulkTransferExecute);
router.post("/BulkUploadDeviceByIMEI", excelUpload.single("file"), ctrl.BulkUploadDeviceByIMEI);

export default router;
