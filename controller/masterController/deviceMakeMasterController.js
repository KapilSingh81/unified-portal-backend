import ResponseService from "../../utils/httpService.js";
import { respond } from "../../utils/portalHelpers.js";
import * as svc from "../../services/masterService/deviceMakeMasterService.js";

/** Lists device make master records. */
export const getDeviceMakeMasterList = async (req, res) => {
  try {
    return ResponseService.success(res, "Device makes fetched successfully", await svc.getDeviceMakeList(req.query));
  } catch (err) {
    return ResponseService.error(res, err.message);
  }
};

/** Fetches a single device make by ID. */
export const getDeviceMakeMasterById = async (req, res) => {
  try {
    const row = await svc.getDeviceMakeById(req.query.deviceMakeId || req.params.id);
    if (!row) return ResponseService.notFound(res, "Device make not found");
    return ResponseService.success(res, "Device make fetched successfully", row);
  } catch (err) {
    return ResponseService.error(res, err.message);
  }
};

/** Creates a device make master record. */
export const AddDeviceMakeMaster = async (req, res) => {
  try {
    return respond(res, await svc.addDeviceMake(req.body, req.actor.userId));
  } catch (err) {
    return ResponseService.error(res, err.message);
  }
};

/** Updates a device make master record. */
export const UpdateDeviceMakeMaster = async (req, res) => {
  try {
    return respond(res, await svc.updateDeviceMake(req.body, req.actor.userId));
  } catch (err) {
    return ResponseService.error(res, err.message);
  }
};

/** Soft-deletes a device make master record. */
export const DeleteDeviceMakeMaster = async (req, res) => {
  try {
    return respond(res, await svc.deleteDeviceMake(req.body, req.actor.userId));
  } catch (err) {
    return ResponseService.error(res, err.message);
  }
};
