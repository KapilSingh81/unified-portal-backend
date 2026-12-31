import ResponseService from "../../utils/httpService.js";
import { readPaging } from "../../utils/listPaging.js";
import { respond } from "../../utils/portalHelpers.js";
import * as svc from "../../services/masterService/deviceCategoryMasterService.js";

/** Lists active device categories. */
export const GetDeviceCategoryList = async (req, res) => {
  try {
    return ResponseService.success(res, "Device categories fetched successfully", await svc.getDeviceCategoryList(readPaging(req.query)));
  } catch (err) {
    return ResponseService.error(res, err.message);
  }
};

/** Creates a device category. */
export const AddDeviceCategoryData = async (req, res) => {
  try {
    return respond(res, await svc.addDeviceCategory(req.body));
  } catch (err) {
    return ResponseService.error(res, err.message);
  }
};

/** Updates a device category. */
export const UpdateDeviceCategoryData = async (req, res) => {
  try {
    return respond(res, await svc.updateDeviceCategory(req.body));
  } catch (err) {
    return ResponseService.error(res, err.message);
  }
};

/** Soft deletes an unused product type. */
export const DeleteDeviceCategoryData = async (req, res) => {
  try {
    return respond(res, await svc.deleteDeviceCategory(req.body ?? {}));
  } catch (err) {
    return ResponseService.error(res, err.message);
  }
};
