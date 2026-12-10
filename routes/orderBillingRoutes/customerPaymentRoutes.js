import { Router } from "express";
import { portalAuth } from "../../middleware/portalAuth.js";
import * as ctrl from "../../controller/orderBillingController/customerPaymentController.js";

const router = Router();

router.post("/CustomerPayment/CustomerMakePayment", ...portalAuth, ctrl.CustomerMakePayment);
router.post("/CustomerPayment/UpdatePaymentInfo", ...portalAuth, ctrl.UpdatePaymentInfo);
router.post("/Payment/GenerateReceipt", ...portalAuth, ctrl.GenerateReceipt);
router.post("/Payment/PaymentDataWithFilter", ...portalAuth, ctrl.PaymentDataWithFilter);
router.post("/Payment/UpdateReceipt", ...portalAuth, ctrl.UpdateReceipt);

export default router;
