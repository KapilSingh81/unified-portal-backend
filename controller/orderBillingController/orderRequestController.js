import ResponseService from "../../utils/httpService.js";
import { respond } from "../../utils/portalHelpers.js";
import * as svc from "../../services/orderBillingService/orderRequestService.js";

/** Creates an order request (v1). */
export const GenerateRequest = async (req, res) => {
  try {
    return respond(res, await svc.generateOrderRequest(req.body, req.actor, false));
  } catch (err) {
    return ResponseService.error(res, err.message);
  }
};

/** Creates an order request (v3). */
export const GenerateRequestv3 = async (req, res) => {
  try {
    return respond(res, await svc.generateOrderRequest(req.body, req.actor, true));
  } catch (err) {
    return ResponseService.error(res, err.message);
  }
};

/** Generates invoice details for an order request (v3). */
export const GenerateRequestInvoiceV3 = async (req, res) => {
  try {
    return respond(res, await svc.generateOrderInvoiceV3(req.body, req.actor));
  } catch (err) {
    return ResponseService.error(res, err.message);
  }
};

/** Records payment against an order request invoice (v3). */
export const GenerateRequestInvoicePaymentV3 = async (req, res) => {
  try {
    return respond(res, await svc.generateOrderInvoicePaymentV3(req.body, req.actor));
  } catch (err) {
    return ResponseService.error(res, err.message);
  }
};

/** Fetches order request dashboard metrics. */
export const GetRequestDashboard = async (req, res) => {
  try {
    return ResponseService.success(res, "Request dashboard fetched", await svc.getRequestDashboard(req.body, req.actor));
  } catch (err) {
    return ResponseService.error(res, err.message);
  }
};

/** Fetches a single order request by ID. */
export const GetRequestById = async (req, res) => {
  try {
    return ResponseService.success(res, "Request details fetched", await svc.getRequestById(req.body, req.actor));
  } catch (err) {
    return ResponseService.error(res, err.message);
  }
};

/** Determines inter/intra-state GST status by ID. */
export const GetInterIntraStatusById = async (req, res) => {
  try {
    return respond(res, await svc.getInterIntraStatusById(req.body, req.actor));
  } catch (err) {
    return ResponseService.error(res, err.message);
  }
};

/** Computes GST and tax breakdown for an order. */
export const GetTaxCalculation = async (req, res) => {
  try {
    return respond(res, await svc.getTaxCalculation(req.body, req.actor));
  } catch (err) {
    return ResponseService.error(res, err.message);
  }
};

/** Updates Razorpay payment transaction status asynchronously. */
export const UpdateRazorPaymentAsync = async (req, res) => {
  try {
    return respond(res, await svc.updateRazorPaymentAsync(req.body));
  } catch (err) {
    return ResponseService.error(res, err.message);
  }
};

/** Lists line-item details for an order request. */
export const GetOrderRequestDetails = async (req, res) => {
  try {
    return ResponseService.success(res, "Order request details fetched", await svc.getOrderRequestDetails(req.body, req.actor));
  } catch (err) {
    return ResponseService.error(res, err.message);
  }
};

/** Updates fulfillment status of an order request. */
export const UpdateRequestOrderStatus = async (req, res) => {
  try {
    return respond(res, await svc.updateRequestOrderStatus(req.body, req.actor));
  } catch (err) {
    return ResponseService.error(res, err.message);
  }
};

/** Lists payment transactions associated with an order request. */
export const GetOrderPaymentDetails = async (req, res) => {
  try {
    return ResponseService.success(res, "Order payment details fetched", await svc.getOrderPaymentDetails(req.body, req.actor));
  } catch (err) {
    return ResponseService.error(res, err.message);
  }
};

/** Updates payment approval status on an order request. */
export const UpdateRequestPaymentStatus = async (req, res) => {
  try {
    return respond(res, await svc.updateRequestPaymentStatus(req.body, req.actor));
  } catch (err) {
    return ResponseService.error(res, err.message);
  }
};
