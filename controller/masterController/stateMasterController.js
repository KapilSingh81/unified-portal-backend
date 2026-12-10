import ResponseService from "../../utils/httpService.js";
import { respond } from "../../utils/portalHelpers.js";
import * as svc from "../../services/masterService/stateMasterService.js";

/** Fetches all active states. */
export const StateList = async (_req, res) => {
  try {
    const data = await svc.getStateList();
    return ResponseService.success(res, "States fetched successfully", data);
  } catch (err) {
    return ResponseService.error(res, err.message);
  }
};

/** Creates a state master record. */
export const AddState = async (req, res) => {
  try {
    return respond(res, await svc.addState({ ...req.body, CreatedBy: req.body.CreatedBy ?? req.actor.userId }));
  } catch (err) {
    return ResponseService.error(res, err.message);
  }
};

/** Updates a state master record. */
export const UpdateState = async (req, res) => {
  try {
    return respond(res, await svc.updateState({ ...req.body, UpdatedBy: req.body.UpdatedBy ?? req.actor.userId }));
  } catch (err) {
    return ResponseService.error(res, err.message);
  }
};
