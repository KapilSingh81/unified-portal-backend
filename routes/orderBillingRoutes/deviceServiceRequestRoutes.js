import { Router } from "express";
import { portalAuth } from "../../middleware/portalAuth.js";
import * as ctrl from "../../controller/orderBillingController/deviceServiceRequestController.js";

const router = Router();
router.use(...portalAuth);

router.post("/GenerateRequest", ctrl.GenerateServiceRequest);
router.post("/GetServiceDashboard", ctrl.GetServiceDashboard);
router.post("/GenerateServiceInvoice", ctrl.GenerateServiceInvoice);
router.post("/GeneratePayment", ctrl.GenerateServicePayment);
router.post("/VerifyPaymentbyAccount", ctrl.VerifyPaymentByAccount);
router.post("/UpdateServiceStatus", ctrl.UpdateServiceStatus);
router.post("/GetOrderPaymentDetails", ctrl.GetServiceOrderPaymentDetails);

export default router;
