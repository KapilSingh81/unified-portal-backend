import ResponseService from "../../utils/httpService.js";
import { respond } from "../../utils/portalHelpers.js";
import * as svc from "../../services/simService/simUploadService.js";

/** Uploads SIM master inventory data from an Excel file. */
export const UploadSimData = async (req, res) => {
  try {
    if (!req.file) return ResponseService.badRequest(res, "Excel file is required");
    const targetUserId = req.query.user_id || req.body.user_id || req.actor.userId;
    return respond(res, await svc.uploadSimDataExcel(req.file.buffer, req.actor, targetUserId));
  } catch (err) {
    return ResponseService.error(res, err.message);
  }
};
