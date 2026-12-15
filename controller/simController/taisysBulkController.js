import ResponseService from "../../utils/httpService.js";
import { respond } from "../../utils/portalHelpers.js";
import * as svc from "../../services/simService/taisysBulkService.js";

/** Verifies ICCIDs before creating a Taisys bulk request. */
export const GenerateTaisysBulkRequestVerify = async (req, res) => {
  try {
    return respond(res, await svc.verifyTaisysBulkRequest(req.body, req.actor));
  } catch (err) {
    return ResponseService.error(res, err.message);
  }
};

/** Creates a Taisys bulk SIM request. */
export const GenerateTaisysBulkRequest = async (req, res) => {
  try {
    return respond(res, await svc.createTaisysBulkRequest(req.body, req.actor));
  } catch (err) {
    return ResponseService.error(res, err.message);
  }
};

/** Lists Taisys bulk SIM requests for the current user. */
export const GetTaisysBulkRequestList = async (req, res) => {
  try {
    const data = await svc.getTaisysBulkRequestList(req.body, req.actor);
    return ResponseService.success(res, "Taisys bulk requests fetched", data);
  } catch (err) {
    return ResponseService.error(res, err.message);
  }
};

/** Fetches Taisys SIM details by ICCID. */
export const GetTaisysSimStatus = async (req, res) => {
  try {
    return ResponseService.success(res, "Taisys SIM details fetched", await svc.getTaisysSimDetails(req.params.iccid));
  } catch (err) {
    return ResponseService.error(res, err.message);
  }
};

/** Fetches Taisys request status by request number. */
export const GetTaisyRequestStatus = async (req, res) => {
  try {
    return ResponseService.success(res, "Taisys request status fetched", await svc.getTaisysRequestStatus(req.params.requestNo));
  } catch (err) {
    return ResponseService.error(res, err.message);
  }
};
