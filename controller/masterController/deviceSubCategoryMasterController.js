import ResponseService from "../../utils/httpService.js";
import { readPaging } from "../../utils/listPaging.js";
import { respond } from "../../utils/portalHelpers.js";
import * as svc from "../../services/masterService/deviceSubCategoryMasterService.js";

/** Lists device subcategories. */
export const GetDeviceSubCategoryList = async (req, res) => {
  try {
    return ResponseService.success(res, "Device subcategories fetched successfully", await svc.getDeviceSubCategoryList(req.body, readPaging(req.body)));
  } catch (err) {
    return ResponseService.error(res, err.message);
  }
};

/** Creates a device subcategory. */
export const AddDeviceSubCategoryData = async (req, res) => {
  try {
    return respond(res, await svc.addDeviceSubCategory(req.body));
  } catch (err) {
    return ResponseService.error(res, err.message);
  }
};

/** Updates a device subcategory. */
export const UpdateDeviceSubCategoryData = async (req, res) => {
  try {
    return respond(res, await svc.updateDeviceSubCategory(req.body));
  } catch (err) {
    return ResponseService.error(res, err.message);
  }
};

export const DeleteDeviceSubCategoryData = async (req, res) => {
  try {
    return respond(res, await svc.deleteDeviceSubCategory(req.body ?? {}));
  } catch (err) {
    return ResponseService.error(res, err.message);
  }
};
