import ResponseService from "../../utils/httpService.js";
import { respond } from "../../utils/portalHelpers.js";
import * as svc from "../../services/planService/customerServiceAccessService.js";

/** Grants a customer access to a service profile. */
export const CreateCustomerServiceAccess = async (req, res) => {
  try {
    const { customerId, serviceId, profileId } = req.params;
    return respond(res, await svc.createCustomerServiceAccess(customerId, serviceId, profileId, req.actor));
  } catch (err) {
    return ResponseService.error(res, err.message);
  }
};

/** Revokes a customer service access mapping. */
export const DeleteCustomerServiceAccess = async (req, res) => {
  try {
    const { customerId, serviceId, profileId } = req.params;
    return respond(res, await svc.deleteCustomerServiceAccess(customerId, serviceId, profileId, req.actor));
  } catch (err) {
    return ResponseService.error(res, err.message);
  }
};

/** Lists all service access mappings for a customer. */
export const CustomerServiceAccessList = async (req, res) => {
  try {
    const data = await svc.customerServiceAccessList(req.params.customerId, req.actor);
    return ResponseService.success(res, "Customer service access fetched successfully", data);
  } catch (err) {
    return ResponseService.error(res, err.message);
  }
};
