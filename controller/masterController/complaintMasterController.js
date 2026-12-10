import ResponseService from "../../utils/httpService.js";
import { respond } from "../../utils/portalHelpers.js";
import * as svc from "../../services/masterService/complaintMasterService.js";

/** Lists complaint master categories. */
export const GetDeviceComplaintList = async (_req, res) => {
  try {
    return ResponseService.success(res, "Complaints fetched", await svc.getDeviceComplaintList());
  } catch (err) {
    return ResponseService.error(res, err.message);
  }
};

/** Creates a complaint master category. */
export const AddDeviceComplaint = async (req, res) => {
  try {
    return respond(res, await svc.addDeviceComplaint(req.body));
  } catch (err) {
    return ResponseService.error(res, err.message);
  }
};

/** Updates a complaint master category. */
export const UpdateDeviceComplaint = async (req, res) => {
  try {
    return respond(res, await svc.updateDeviceComplaint(req.body));
  } catch (err) {
    return ResponseService.error(res, err.message);
  }
};

/** Deletes a complaint master category. */
export const DeleteDeviceComplaint = async (req, res) => {
  try {
    return respond(res, await svc.deleteDeviceComplaint(req.body));
  } catch (err) {
    return ResponseService.error(res, err.message);
  }
};
