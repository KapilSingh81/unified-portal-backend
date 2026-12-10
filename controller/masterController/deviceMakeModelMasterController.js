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

/** Fetches a single device make model by ID. */
export const GetDeviceMakeModelMasterById = async (req, res) => {
  try {
    const row = await svc.getDeviceMakeModelById(req.query.deviceMakeModelId || req.params.id);
    if (!row) return ResponseService.notFound(res, "Device model not found");
    return ResponseService.success(res, "Device model fetched successfully", row);
  } catch (err) {
    return ResponseService.error(res, err.message);
  }
};

/** Lists device make models for a given deviceMakeId. */
export const GetDeviceMakeModelListByMakeId = async (req, res) => {
  try {
    const data = await svc.getDeviceMakeModelsByMakeId(req.query.deviceMakeId || req.params.deviceMakeId);
    return ResponseService.success(res, "Device models fetched successfully", data);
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
