import ResponseService from "../../utils/httpService.js";
import { respond } from "../../utils/portalHelpers.js";
import * as shipping from "../../services/accountService/shippingAddressService.js";
import * as renewals from "../../services/accountService/renewalService.js";
import * as svc from "../../services/accountService/accountService.js";

const handle = (run) => async (req, res) => {
  try {
    return respond(res, await run(req));
  } catch (error) {
    // AccountError carries the answer for the user; anything else is a real failure
    if (error.name === "Error" && error.status >= 400 && error.status < 500) {
      return ResponseService.error(res, error.message, null, error.status);
    }
    console.error("Account error:", error);
    return ResponseService.error(res, "Something went wrong. Please try again");
  }
};
const body = (req) => (req.body && typeof req.body === "object" ? req.body : {});

export const Summary = handle((req) => svc.getSummary(req.actor));
export const Passbook = handle((req) => svc.getPassbook(req.query, req.actor));
export const Buyers = handle((req) => svc.getBuyers(req.actor));
export const SaveUpi = handle((req) => svc.saveUpi(body(req), req.actor));
export const UpiQr = handle((req) => svc.getUpiQr(req.query, req.actor));
export const Topups = handle((req) => svc.getTopups(req.query, req.actor));
export const AddTopup = handle((req) => svc.addTopup(body(req), req.actor));
export const DecideTopup = handle((req) => svc.decideTopup(body(req), req.actor));
export const DevicePlans = handle((req) => svc.getMyPlans(req.actor));
export const SaveDevicePlan = handle((req) => svc.savePlan(body(req), req.actor));
export const DeleteDevicePlan = handle((req) => svc.deletePlan(body(req), req.actor));
export const Catalog = handle((req) => svc.getCatalog(req.actor));
export const Requests = handle((req) => svc.getRequests(req.query, req.actor));
export const RequestDevices = handle((req) => svc.getRequestDevices(req.query, req.actor));
export const AddRequest = handle((req) => svc.addRequest(body(req), req.actor));
export const OrderBill = handle((req) => svc.getOrderBill(req.query, req.actor));
export const ShippingAddresses = handle((req) => shipping.getShippingAddresses(req.actor));
export const SaveShippingAddress = handle((req) => shipping.saveShippingAddress(body(req), req.actor));
export const DeleteShippingAddress = handle((req) => shipping.deleteShippingAddress(body(req), req.actor));
export const AcceptRequest = handle((req) => svc.acceptRequest(body(req), req.actor));
export const DispatchRequest = handle((req) => svc.dispatchRequest(body(req), req.actor));
export const RejectRequest = handle((req) => svc.rejectRequest(body(req), req.actor));
export const RenewDevices = handle((req) => renewals.getRenewDevices(req.actor));
export const RenewOptions = handle((req) => renewals.getRenewOptions(body(req), req.actor));
export const Renew = handle((req) => renewals.renew(body(req), req.actor));
export const Renewals = handle((req) => renewals.getRenewals(req.query, req.actor));
export const RenewalDevices = handle((req) => renewals.getRenewalDevices(req.query, req.actor));
export const CancelRequest = handle((req) => svc.cancelRequest(body(req), req.actor));
