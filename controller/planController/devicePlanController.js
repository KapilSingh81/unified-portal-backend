import ResponseService from "../../utils/httpService.js";
import { respond } from "../../utils/portalHelpers.js";
import * as svc from "../../services/planService/devicePlanService.js";

/** Creates a device/customer plan entry. */
export const CreateDevicePlan = async (req, res) => {
  try {
    return respond(res, await svc.createDevicePlan(req.body, req.actor));
  } catch (err) {
    return ResponseService.error(res, err.message);
  }
};

/** Lists customer plans with pagination and filters. */
export const GetCustomerPlans = async (req, res) => {
  try {
    return ResponseService.success(res, "Customer plans fetched successfully", await svc.getCustomerPlansPaginated(req.query, req.actor));
  } catch (err) {
    return ResponseService.error(res, err.message);
  }
};

/** Updates a customer device plan entry. */
export const UpdateCustomerPlan = async (req, res) => {
  try {
    return respond(res, await svc.updateCustomerPlan(req.body, req.actor));
  } catch (err) {
    return ResponseService.error(res, err.message);
  }
};

/** Deletes a customer device plan entry. */
export const DeleteCustomerPlan = async (req, res) => {
  try {
    const id = req.query.id || req.params.id;
    return respond(res, await svc.deleteCustomerPlan(id, req.actor));
  } catch (err) {
    return ResponseService.error(res, err.message);
  }
};

/** Fetches a single customer device plan by ID. */
export const GetCustomerPlanById = async (req, res) => {
  try {
    const data = await svc.getCustomerPlanById(req.params.planId, req.actor);
    if (!data) return ResponseService.notFound(res, "Customer plan not found");
    return ResponseService.success(res, "Customer plan fetched successfully", data);
  } catch (err) {
    return ResponseService.error(res, err.message);
  }
};
