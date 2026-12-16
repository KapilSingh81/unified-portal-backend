import ResponseService from "../../utils/httpService.js";
import { respond } from "../../utils/portalHelpers.js";
import * as svc from "../../services/masterService/idProofMasterService.js";

/** Lists active ID proof types. */
export const GetIDProofList = async (_req, res) => {
  try {
    return ResponseService.success(res, "ID proof types fetched successfully", await svc.getIdProofList());
  } catch (err) {
    return ResponseService.error(res, err.message);
  }
};

/** Creates an ID proof type. */
export const AddIdProof = async (req, res) => {
  try {
    return respond(res, await svc.addIdProof(req.body));
  } catch (err) {
    return ResponseService.error(res, err.message);
  }
};

/** Updates an ID proof type. */
export const UpdateIdProof = async (req, res) => {
  try {
    return respond(res, await svc.updateIdProof(req.body));
  } catch (err) {
    return ResponseService.error(res, err.message);
  }
};

/** Soft-deletes an ID proof type. */
export const DeleteIdProof = async (req, res) => {
  try {
    return respond(res, await svc.deleteIdProof(req.query.id || req.params.id));
  } catch (err) {
    return ResponseService.error(res, err.message);
  }
};
