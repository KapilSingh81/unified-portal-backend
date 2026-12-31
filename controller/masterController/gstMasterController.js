import ResponseService from "../../utils/httpService.js";
import { readPaging } from "../../utils/listPaging.js";
import { respond } from "../../utils/portalHelpers.js";
import * as svc from "../../services/masterService/gstMasterService.js";

/** Lists active GST configurations. */
export const GetGSTList = async (req, res) => {
  try {
    return ResponseService.success(res, "GST list fetched successfully", await svc.getGstList(readPaging(req.query)));
  } catch (err) {
    return ResponseService.error(res, err.message);
  }
};

/** Creates a GST rate record. */
export const CreateGST = async (req, res) => {
  try {
    return respond(res, await svc.createGst(req.body));
  } catch (err) {
    return ResponseService.error(res, err.message);
  }
};

/** Updates a GST rate record. */
export const UpdateGST = async (req, res) => {
  try {
    return respond(res, await svc.updateGst(req.body));
  } catch (err) {
    return ResponseService.error(res, err.message);
  }
};

export const DeleteGST = async (req, res) => {
  try {
    return respond(res, await svc.deleteGst(req.body ?? {}));
  } catch (err) {
    return ResponseService.error(res, err.message);
  }
};
