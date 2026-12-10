import ResponseService from "../../utils/httpService.js";
import { respond } from "../../utils/portalHelpers.js";
import * as svc from "../../services/orderBillingService/billingService.js";

/** Generates a billing invoice record. */
export const GenerateInvoice = async (req, res) => {
  try {
    return respond(res, await svc.generateBillingInvoice(req.body, req.actor));
  } catch (err) {
    return ResponseService.error(res, err.message);
  }
};

/** Records billed items issued against an invoice. */
export const ItemIssue = async (req, res) => {
  try {
    return respond(res, await svc.billingItemIssue(req.body, req.actor));
  } catch (err) {
    return ResponseService.error(res, err.message);
  }
};
