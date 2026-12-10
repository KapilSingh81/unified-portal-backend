import ResponseService from "../../utils/httpService.js";
import { respond } from "../../utils/portalHelpers.js";
import * as svc from "../../services/accountService/managerService.js";

/** Lists company managers filtered by request body. */
export const ManagerList = async (req, res) => {
  try {
    return ResponseService.success(res, "Managers fetched successfully", await svc.getManagerList(req.body, req.actor));
  } catch (err) {
    return ResponseService.error(res, err.message);
  }
};

/** Creates a company manager record. */
export const AddManager = async (req, res) => {
  try {
    return respond(res, await svc.addManager(req.body, req.actor));
  } catch (err) {
    return ResponseService.error(res, err.message);
  }
};

/** Updates a company manager record. */
export const UpdateManager = async (req, res) => {
  try {
    return respond(res, await svc.updateManager(req.body, req.actor));
  } catch (err) {
    return ResponseService.error(res, err.message);
  }
};
