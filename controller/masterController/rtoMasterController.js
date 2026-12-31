import ResponseService from "../../utils/httpService.js";
import { readPaging } from "../../utils/listPaging.js";
import { respond } from "../../utils/portalHelpers.js";
import * as svc from "../../services/masterService/rtoMasterService.js";

/** Fetches RTO master records. */
export const RTOList = async (req, res) => {
  try {
    const data = await svc.getRtoList(req.body, readPaging(req.body));
    return ResponseService.success(res, "RTOs fetched successfully", data);
  } catch (err) {
    return ResponseService.error(res, err.message);
  }
};

/** Creates an RTO master record. */
export const AddRTO = async (req, res) => {
  try {
    return respond(res, await svc.addRto({ ...req.body, CreatedBy: req.body.CreatedBy ?? req.actor.userId }));
  } catch (err) {
    return ResponseService.error(res, err.message);
  }
};

/** Updates an RTO master record. */
export const UpdateRTO = async (req, res) => {
  try {
    return respond(res, await svc.updateRto({ ...req.body, UpdatedBy: req.body.UpdatedBy ?? req.actor.userId }));
  } catch (err) {
    return ResponseService.error(res, err.message);
  }
};
