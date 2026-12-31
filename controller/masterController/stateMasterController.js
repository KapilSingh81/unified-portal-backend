import ResponseService from "../../utils/httpService.js";
import { readPaging } from "../../utils/listPaging.js";
import { respond } from "../../utils/portalHelpers.js";
import * as svc from "../../services/masterService/stateMasterService.js";

/** Fetches all active states. */
export const StateList = async (req, res) => {
  try {
    const data = await svc.getStateList(readPaging(req.query));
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
