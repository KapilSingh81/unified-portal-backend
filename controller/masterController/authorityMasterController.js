import ResponseService from "../../utils/httpService.js";
import { respond } from "../../utils/portalHelpers.js";
import * as svc from "../../services/masterService/authorityMasterService.js";

/** Lists active regulatory authorities. */
export const GetAuthorityList = async (_req, res) => {
  try {
    return ResponseService.success(res, "Authorities fetched successfully", await svc.getAuthorityList());
  } catch (err) {
    return ResponseService.error(res, err.message);
  }
};

/** Creates an authority master record. */
export const AddAuthorityData = async (req, res) => {
  try {
    return respond(res, await svc.addAuthority({ ...req.body, CreatedBy: req.body.CreatedBy ?? req.actor.userId }));
  } catch (err) {
    return ResponseService.error(res, err.message);
  }
};

/** Updates an authority master record. */
export const UpdateAuthorityData = async (req, res) => {
  try {
    return respond(res, await svc.updateAuthority({ ...req.body, UpdatedBy: req.body.UpdatedBy ?? req.actor.userId }));
  } catch (err) {
    return ResponseService.error(res, err.message);
  }
};
