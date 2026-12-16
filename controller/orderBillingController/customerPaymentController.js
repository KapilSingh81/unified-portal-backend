import ResponseService from "../../utils/httpService.js";
import { respond } from "../../utils/portalHelpers.js";
import * as svc from "../../services/orderBillingService/customerPaymentService.js";

/** Initiates a customer payment record. */
export const CustomerMakePayment = async (req, res) => {
  try {
    return respond(res, await svc.customerMakePayment(req.body, req.actor));
  } catch (err) {
    return ResponseService.error(res, err.message);
  }
};

/** Generates a manual/cash payment receipt. */
export const GenerateReceipt = async (req, res) => {
  try {
    return respond(res, await svc.generateCashReceipt(req.body, req.actor));
  } catch (err) {
    return ResponseService.error(res, err.message);
  }
};

/** Lists customer payments using date/status filters. */
export const PaymentDataWithFilter = async (req, res) => {
  try {
    return ResponseService.success(res, "Payments fetched", await svc.paymentDataWithFilter(req.body, req.actor));
  } catch (err) {
    return ResponseService.error(res, err.message);
  }
};
