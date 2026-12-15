import ResponseService from "../../utils/httpService.js";
import { respond } from "../../utils/portalHelpers.js";
import * as svc from "../../services/planService/customerPlanService.js";
import * as devicePlanSvc from "../../services/planService/devicePlanService.js";

/** Creates a customer plan mapping. */
export const CustomerPlanCreate = async (req, res) => {
  try {
    return respond(res, await devicePlanSvc.createDevicePlan(req.body, req.actor));
  } catch (err) {
    return ResponseService.error(res, err.message);
  }
};

/** Updates a customer plan mapping. */
export const CustomerPlanUpdate = async (req, res) => {
  try {
    return respond(res, await devicePlanSvc.updateCustomerPlan(req.body, req.actor));
  } catch (err) {
    return ResponseService.error(res, err.message);
  }
};

/** Deletes a customer plan mapping. */
export const CustomerPlanDelete = async (req, res) => {
  try {
    return respond(res, await devicePlanSvc.deleteCustomerPlan(req.body.pk_plan_id, req.actor));
  } catch (err) {
    return ResponseService.error(res, err.message);
  }
};

/** Lists plans configured for a customer. */
export const CustomerPlanList = async (req, res) => {
  try {
    const data = await svc.customerPlanList(req.params.custId, req.actor);
    return ResponseService.success(res, "Customer plans fetched successfully", data);
  } catch (err) {
    return ResponseService.error(res, err.message);
  }
};

/** Assigns default plans to a customer. */
export const SetDefaultCustomerPlan = async (req, res) => {
  try {
    return respond(res, await svc.setDefaultCustomerPlan(req.params.custId, req.actor));
  } catch (err) {
    return ResponseService.error(res, err.message);
  }
};
