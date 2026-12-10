import { Router } from "express";
import { portalAuth } from "../../middleware/portalAuth.js";
import * as ctrl from "../../controller/supportReportController/activationReportController.js";

const router = Router();

router.post("/Report/UserWiseCollection", ...portalAuth, ctrl.UserWiseCollection);
router.post("/Report/PaymentHistoryDataViaRequestid", ...portalAuth, ctrl.PaymentHistoryDataViaRequestId);
router.post("/Report/ActivationReport", ...portalAuth, ctrl.ActivationReport);
router.post("/Report/ActivationReportV2", ...portalAuth, ctrl.ActivationReportV2);
router.post("/Report/ActivationNotificationReport", ...portalAuth, ctrl.ActivationNotificationReport);
router.post("/Report/GetImeiDetails-InBulk", ...portalAuth, ctrl.GetImeiDetailsInBulk);
router.post("/Report/GetDeviceDataReportByImeis", ...portalAuth, ctrl.GetDeviceDataReportByImeis);

export default router;
