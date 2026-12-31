import ResponseService from "../../utils/httpService.js";
import { readPaging } from "../../utils/listPaging.js";
import { respond } from "../../utils/portalHelpers.js";
import * as svc from "../../services/masterService/backendMasterService.js";

/** Lists backend servers. */
export const BackendList = async (req, res) => {
  try {
    return ResponseService.success(res, "Backends fetched successfully", await svc.getBackendList(readPaging(req.query)));
  } catch (err) {
    return ResponseService.error(res, err.message);
  }
};

/** Creates a backend server master record. */
export const AddBackend = async (req, res) => {
  try {
    return respond(res, await svc.addBackend(req.body, req.actor.userId));
  } catch (err) {
    return ResponseService.error(res, err.message);
  }
};

/** Updates a backend server master record. */
export const UpdateBackend = async (req, res) => {
  try {
    return respond(res, await svc.updateBackend(req.body, req.actor.userId));
  } catch (err) {
    return ResponseService.error(res, err.message);
  }
};

/** Soft-deletes a backend server master record. */
export const DeleteBackendData = async (req, res) => {
  try {
    return respond(res, await svc.deleteBackend(req.body, req.actor.userId));
  } catch (err) {
    return ResponseService.error(res, err.message);
  }
};
