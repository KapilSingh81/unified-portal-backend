import ResponseService from "../../utils/httpService.js";
import { respond } from "../../utils/portalHelpers.js";
import * as svc from "../../services/masterService/authorityPlanMasterService.js";

/** Lists active authority plans. */
export const GetAuthorityPlanList = async (_req, res) => {
  try {
    return ResponseService.success(res, "Authority plans fetched successfully", await svc.getAuthorityPlanList());
  } catch (err) {
    return ResponseService.error(res, err.message);
  }
};

/** Creates an authority plan record. */
export const AddAuthorityPlanData = async (req, res) => {
  try {
    return respond(res, await svc.addAuthorityPlan({ ...req.body, CreatedBy: req.body.CreatedBy ?? req.actor.userId }));
  } catch (err) {
    return ResponseService.error(res, err.message);
  }
};

/** Updates an authority plan record. */
export const UpdateAuthorityPlanData = async (req, res) => {
  try {
    return respond(res, await svc.updateAuthorityPlan({ ...req.body, UpdatedBy: req.body.UpdatedBy ?? req.actor.userId }));
  } catch (err) {
    return ResponseService.error(res, err.message);
  }
};
