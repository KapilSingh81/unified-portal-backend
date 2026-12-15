import ResponseService from "../../utils/httpService.js";
import { respond } from "../../utils/portalHelpers.js";
import * as svc from "../../services/simService/simWhitelistService.js";

/** Creates a SIM IP/MSISDN whitelist request. */
export const GenerateSimWhiteRequest = async (req, res) => {
  try {
    return respond(res, await svc.generateSimWhiteRequest(req.body, req.actor));
  } catch (err) {
    return ResponseService.error(res, err.message);
  }
};

/** Submits a SIM whitelist request to the provider. */
export const PostSimWhiteRequest = async (req, res) => {
  try {
    return respond(res, await svc.postSimWhiteRequest(req.body, req.actor));
  } catch (err) {
    return ResponseService.error(res, err.message);
  }
};

/** Lists SIM whitelist requests. */
export const GetSimWhiteRequest = async (req, res) => {
  try {
    return ResponseService.success(res, "Whitelist requests fetched", await svc.getSimWhiteRequest(req.body, req.actor));
  } catch (err) {
    return ResponseService.error(res, err.message);
  }
};

/** Rejects a SIM whitelist request parent/child entry. */
export const RejectRequest = async (req, res) => {
  try {
    return respond(res, await svc.rejectWhiteRequest(req.query.parentId, req.query.childId, req.actor));
  } catch (err) {
    return ResponseService.error(res, err.message);
  }
};

/** Fetches whitelist profile defaults for the authenticated customer. */
export const GetWhiteListCustomerProfile = async (req, res) => {
  try {
    return ResponseService.success(res, "Whitelist customer profiles fetched", await svc.getWhiteListCustomerProfile(req.actor));
  } catch (err) {
    return ResponseService.error(res, err.message);
  }
};

/** Updates SIM whitelist details. */
export const UpdateWhiteListing = async (req, res) => {
  try {
    return respond(res, await svc.updateWhiteListing(req.body, req.actor));
  } catch (err) {
    return ResponseService.error(res, err.message);
  }
};

/** Lists SIM whitelist parent batches. */
export const GetSimWhiteRequestParent = async (req, res) => {
  try {
    return ResponseService.success(res, "Whitelist parents fetched", await svc.getSimWhiteRequestParent(req.body, req.actor));
  } catch (err) {
    return ResponseService.error(res, err.message);
  }
};

/** Lists SIM whitelist child records (v1). */
export const GetSimWhiteRequestChild = async (req, res) => {
  try {
    return ResponseService.success(res, "Whitelist children fetched", await svc.getSimWhiteRequestChild(req.body, req.actor, false));
  } catch (err) {
    return ResponseService.error(res, err.message);
  }
};

/** Lists SIM whitelist child records (v2). */
export const GetSimWhiteRequestChildV2 = async (req, res) => {
  try {
    return ResponseService.success(res, "Whitelist children V2 fetched", await svc.getSimWhiteRequestChild(req.body, req.actor, true));
  } catch (err) {
    return ResponseService.error(res, err.message);
  }
};
