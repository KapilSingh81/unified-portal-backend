import ResponseService from "../../utils/httpService.js";
import { respond } from "../../utils/portalHelpers.js";
import * as svc from "../../services/masterService/deviceMakeModelMasterService.js";

/** Lists device make model master records. */
export const GetDeviceMakeModelMasterList = async (req, res) => {
  try {
    return ResponseService.success(res, "Device models fetched successfully", await svc.getDeviceMakeModelList(req.query));
  } catch (err) {
    return ResponseService.error(res, err.message);
  }
};

/** Creates a device make model master record. */
export const AddDeviceMakeModelMaster = async (req, res) => {
  try {
    return respond(res, await svc.addDeviceMakeModel(req.body, req.actor.userId));
  } catch (err) {
    return ResponseService.error(res, err.message);
  }
};

/** Updates a device make model master record. */
export const UpdateDeviceMakeModelMaster = async (req, res) => {
  try {
    return respond(res, await svc.updateDeviceMakeModel(req.body, req.actor.userId));
  } catch (err) {
    return ResponseService.error(res, err.message);
  }
};

/** Soft-deletes a device make model master record. */
export const DeleteDeviceMakeModelMaster = async (req, res) => {
  try {
    return respond(res, await svc.deleteDeviceMakeModel(req.body, req.actor.userId));
  } catch (err) {
    return ResponseService.error(res, err.message);
  }
};
