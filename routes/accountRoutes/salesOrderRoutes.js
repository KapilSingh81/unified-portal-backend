import { Router } from "express";
import { portalAuth } from "../../middleware/portalAuth.js";
import { excelUpload } from "../../utils/portalHelpers.js";
import * as ctrl from "../../controller/accountController/salesOrderController.js";

const router = Router();
router.use(...portalAuth);

router.post("/GenerateSales", ctrl.GenerateSales);
router.post("/GetGenerateSales", ctrl.GetGenerateSales);
router.post("/CheckDeviceBalance", ctrl.CheckDeviceBalance);
router.post("/CreateSalesOrder", ctrl.CreateSalesOrder);
router.post("/SalesOrderList", ctrl.SalesOrderList);
router.post("/SalesDeviceUpload", excelUpload.single("file"), ctrl.SalesDeviceUpload);
router.post("/SalesDeviceUploadValidate", excelUpload.single("file"), ctrl.SalesDeviceUploadValidate);
router.post("/SalesDeviceUploadList", ctrl.SalesDeviceUploadList);
router.post("/UpdateDocketNumber", ctrl.UpdateDocketNumber);
router.post("/UpdateSalesOrder", ctrl.UpdateSalesOrder);
router.post("/DeleteSalesOrderById", ctrl.DeleteSalesOrderById);

export default router;
