import ResponseService from "../../utils/httpService.js";
import { respond } from "../../utils/portalHelpers.js";
import * as svc from "../../services/masterService/serviceMasterService.js";

/** Lists device services. */
export const GetDeviceServiceList = async (_req, res) => {
  try {
    return ResponseService.success(res, "Device services fetched successfully", await svc.getServiceList());
  } catch (err) {
    return ResponseService.error(res, err.message);
  }
};

/** Creates a device service master record. */
export const AddDeviceService = async (req, res) => {
  try {
    return respond(res, await svc.addService(req.body));
  } catch (err) {
    return ResponseService.error(res, err.message);
  }
};

/** Updates a device service master record. */
export const UpdateDeviceService = async (req, res) => {
  try {
    return respond(res, await svc.updateService(req.body));
  } catch (err) {
    return ResponseService.error(res, err.message);
  }
};

/** Soft-deletes a device service master record. */
export const DeleteDeviceService = async (req, res) => {
  try {
    return respond(res, await svc.deleteService(req.body));
  } catch (err) {
    return ResponseService.error(res, err.message);
  }
};
