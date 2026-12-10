import { Router } from "express";
import { portalAuth } from "../../middleware/portalAuth.js";
import * as ctrl from "../../controller/orderBillingController/orderRequestController.js";

const router = Router();
router.use(...portalAuth);

router.post("/GenerateRequest", ctrl.GenerateRequest);
router.post("/GenerateRequestv3", ctrl.GenerateRequestv3);
router.post("/GenerateRequestInvoiceV3", ctrl.GenerateRequestInvoiceV3);
router.post("/GenerateRequestInvoicePaymentV3", ctrl.GenerateRequestInvoicePaymentV3);
router.post("/GetRequestDashboard", ctrl.GetRequestDashboard);
router.post("/GetRequestById", ctrl.GetRequestById);
router.post("/GetInterIntraStatusById", ctrl.GetInterIntraStatusById);
router.post("/GetTaxCalculation", ctrl.GetTaxCalculation);
router.post("/UpdateRazorPaymentAsync", ctrl.UpdateRazorPaymentAsync);
router.post("/GetOrderRequestDetails", ctrl.GetOrderRequestDetails);
router.post("/UpdateRequestOrderStatus", ctrl.UpdateRequestOrderStatus);
router.post("/GetOrderPaymentDetails", ctrl.GetOrderPaymentDetails);
router.post("/UpdateRequestPaymentStatus", ctrl.UpdateRequestPaymentStatus);

export default router;
