import ResponseService from "../../utils/httpService.js";
import { readPaging } from "../../utils/listPaging.js";
import { respond } from "../../utils/portalHelpers.js";
import * as svc from "../../services/planService/planSubCategoryService.js";

/** Lists plan subcategories. */
export const GetPlanSubCategoryList = async (req, res) => {
  try {
    const data = await svc.getPlanSubCategoryList(readPaging(req.query));
    return ResponseService.success(res, "Plan subcategories fetched successfully", data);
  } catch (err) {
    return ResponseService.error(res, err.message);
  }
};

/** Creates a plan subcategory. */
export const CreatePlanSubCategory = async (req, res) => {
  try {
    return respond(res, await svc.createPlanSubCategory(req.body, req.actor.userId));
  } catch (err) {
    return ResponseService.error(res, err.message);
  }
};

/** Updates a plan subcategory. */
export const UpdatePlanSubCategory = async (req, res) => {
  try {
    return respond(res, await svc.updatePlanSubCategory(req.body, req.actor.userId));
  } catch (err) {
    return ResponseService.error(res, err.message);
  }
};

/** Soft-deletes a plan subcategory. */
export const DeletePlanSubCategory = async (req, res) => {
  try {
    return respond(res, await svc.deletePlanSubCategory(req.body, req.actor.userId));
  } catch (err) {
    return ResponseService.error(res, err.message);
  }
};
