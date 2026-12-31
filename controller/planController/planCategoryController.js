import ResponseService from "../../utils/httpService.js";
import { readPaging } from "../../utils/listPaging.js";
import { respond } from "../../utils/portalHelpers.js";
import * as svc from "../../services/planService/planCategoryService.js";

/** Lists plan categories filtered by role access. */
export const GetPlanCategoryList = async (req, res) => {
  try {
    if (!req.actor.isAdmin) {
      const data = await svc.getPlanCategoryListByUserId(req.actor, readPaging(req.query));
      return ResponseService.success(res, "Plan categories fetched successfully", data);
    }
    const data = await svc.getPlanCategoryList(readPaging(req.query));
    return ResponseService.success(res, "Plan categories fetched successfully", data);
  } catch (err) {
    return ResponseService.error(res, err.message);
  }
};

/** Creates a plan category. */
export const CreatePlanCategory = async (req, res) => {
  try {
    return respond(res, await svc.createPlanCategory(req.body, req.actor.userId));
  } catch (err) {
    return ResponseService.error(res, err.message);
  }
};

/** Updates a plan category. */
export const UpdatePlanCategory = async (req, res) => {
  try {
    return respond(res, await svc.updatePlanCategory(req.body, req.actor.userId));
  } catch (err) {
    return ResponseService.error(res, err.message);
  }
};

/** Soft-deletes a plan category. */
export const DeletePlanCategory = async (req, res) => {
  try {
    return respond(res, await svc.deletePlanCategory(req.body, req.actor.userId));
  } catch (err) {
    return ResponseService.error(res, err.message);
  }
};

/** Fetches applicable plan categories by SIM ICCID. */
export const GetPlanCategoryListByIccid = async (req, res) => {
  try {
    return respond(res, await svc.getPlanCategoryListByIccid(req.params.iccid));
  } catch (err) {
    return ResponseService.error(res, err.message);
  }
};
