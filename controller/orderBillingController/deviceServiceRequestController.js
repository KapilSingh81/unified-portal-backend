import ResponseService from "../../utils/httpService.js";
import { respond } from "../../utils/portalHelpers.js";
import * as svc from "../../services/orderBillingService/deviceServiceRequestService.js";
import { getOrderPaymentDetails } from "../../services/orderBillingService/orderRequestService.js";

/** Creates a device service/renewal request. */
export const GenerateServiceRequest = async (req, res) => {
  try {
    return respond(res, await svc.generateDeviceServiceRequest(req.body, req.actor));
  } catch (err) {
    return ResponseService.error(res, err.message);
  }
};

/** Fetches device service request dashboard list. */
export const GetServiceDashboard = async (req, res) => {
  try {
    return ResponseService.success(res, "Service dashboard fetched", await svc.getServiceDashboard(req.body, req.actor));
  } catch (err) {
    return ResponseService.error(res, err.message);
  }
};

/** Generates invoice for a device service request. */
export const GenerateServiceInvoice = async (req, res) => {
  try {
    return respond(res, await svc.generateServiceInvoice(req.body, req.actor));
  } catch (err) {
    return ResponseService.error(res, err.message);
  }
};

/** Initiates or records payment for a device service request. */
export const GenerateServicePayment = async (req, res) => {
  try {
    return respond(res, await svc.generateServicePayment(req.body, req.actor));
  } catch (err) {
    return ResponseService.error(res, err.message);
  }
};

/** Verifies service payment by accounts team. */
export const VerifyPaymentByAccount = async (req, res) => {
  try {
    return respond(res, await svc.verifyServicePaymentByAccount(req.body, req.actor));
  } catch (err) {
    return ResponseService.error(res, err.message);
  }
};

/** Updates service request status. */
export const UpdateServiceStatus = async (req, res) => {
  try {
    return respond(res, await svc.updateServiceStatus(req.body, req.actor));
  } catch (err) {
    return ResponseService.error(res, err.message);
  }
};

/** Lists payment records for a service order. */
export const GetServiceOrderPaymentDetails = async (req, res) => {
  try {
    return ResponseService.success(
      res,
      "Service order payment details fetched",
      await getOrderPaymentDetails({ ...req.body, isService: 1 }, req.actor)
    );
  } catch (err) {
    return ResponseService.error(res, err.message);
  }
};
