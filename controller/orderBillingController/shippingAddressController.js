import ResponseService from "../../utils/httpService.js";
import { respond } from "../../utils/portalHelpers.js";
import * as svc from "../../services/orderBillingService/shippingAddressService.js";

/** Lists saved shipping addresses for a user. */
export const GetShippingAddressList = async (req, res) => {
  try {
    return ResponseService.success(res, "Shipping addresses fetched", await svc.getShippingAddressList(req.body, req.actor));
  } catch (err) {
    return ResponseService.error(res, err.message);
  }
};

/** Creates a shipping address. */
export const AddShippingAddress = async (req, res) => {
  try {
    return respond(res, await svc.addShippingAddress(req.body, req.actor));
  } catch (err) {
    return ResponseService.error(res, err.message);
  }
};

/** Updates a shipping address. */
export const UpdateShippingAddress = async (req, res) => {
  try {
    return respond(res, await svc.updateShippingAddress(req.body, req.actor));
  } catch (err) {
    return ResponseService.error(res, err.message);
  }
};

/** Soft-deletes a shipping address. */
export const DeleteShippingAddress = async (req, res) => {
  try {
    return respond(res, await svc.deleteShippingAddress(req.body, req.actor));
  } catch (err) {
    return ResponseService.error(res, err.message);
  }
};
