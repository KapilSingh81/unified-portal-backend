import ResponseService from "../../utils/httpService.js";
import { respond } from "../../utils/portalHelpers.js";
import * as svc from "../../services/simService/simRequestService.js";
import { updateSimDetailsByIccid } from "../../utils/taisysClient.js";

/** Lists SIM plan categories for the authenticated customer. */
export const GetSimPlanCategoryList = async (req, res) => {
  try {
    return respond(res, await svc.getSimPlanCategoryList(req.actor));
  } catch (err) {
    return ResponseService.error(res, err.message);
  }
};

/** Lists SIM plan subcategories by category ID. */
export const GetSimPlanSubCategoryList = async (req, res) => {
  try {
    return respond(res, await svc.getSimPlanSubCategoryList(req.actor, req.params.category_id));
  } catch (err) {
    return ResponseService.error(res, err.message);
  }
};

/** Fetches plan rates configured for the customer. */
export const GetUserPlanRateList = async (req, res) => {
  try {
    return respond(res, await svc.getUserPlanRateList(req.params, req.actor));
  } catch (err) {
    return ResponseService.error(res, err.message);
  }
};

/** Submits a SIM activation/renewal request via provider API. */
export const GenerateSimRequest = async (req, res) => {
  try {
    return respond(res, await svc.generateSimRequest(req.body, req.actor));
  } catch (err) {
    return ResponseService.error(res, err.message);
  }
};

/** Submits a local SIM activation/renewal request. */
export const GenerateSimRequestLocal = async (req, res) => {
  try {
    return respond(res, await svc.generateSimRequestLocal(req.body, req.actor));
  } catch (err) {
    return ResponseService.error(res, err.message);
  }
};

/** Fetches Taisys SIM status by request ID. */
export const GetTaisysSimStatusAsync = async (req, res) => {
  try {
    const reqId = req.params.req_id || req.query.req_id;
    const data = await svc.getTaisysSimStatus(reqId);
    return ResponseService.success(res, "Taisys SIM status fetched", data);
  } catch (err) {
    return ResponseService.error(res, err.message);
  }
};

/** Syncs a single SIM's details by ICCID. */
export const UpdateSimDetailsAsync = async (req, res) => {
  try {
    const data = await updateSimDetailsByIccid(req.params.deviceIccid);
    return ResponseService.success(res, "SIM details updated", data);
  } catch (err) {
    return ResponseService.error(res, err.message);
  }
};

/** Syncs SIM details in bulk for an ICCID array. */
export const UpdateSimDetailsAsyncBulk = async (req, res) => {
  try {
    const iccids = Array.isArray(req.body) ? req.body : req.body?.iccids || [];
    const results = [];
    for (const iccid of iccids) {
      try {
        results.push({ iccid, ok: true, data: await updateSimDetailsByIccid(iccid) });
      } catch (e) {
        results.push({ iccid, ok: false, error: e.message });
      }
    }
    return ResponseService.success(res, "Bulk SIM details processed", results);
  } catch (err) {
    return ResponseService.error(res, err.message);
  }
};

/** Batch updates SIM details via service helper. */
export const UpdateBulkSimDetailsAsync = async (req, res) => {
  try {
    const list = req.body?.DeviceIccidList || req.body || [];
    const data = await svc.updateBulkSimDetails(list);
    return ResponseService.success(res, "Bulk SIM details updated", data);
  } catch (err) {
    return ResponseService.error(res, err.message);
  }
};

/** Runs Taisys pending SIM status scheduler job. */
export const GetTaisysSimStatusAsyncByScheduler = async (_req, res) => {
  try {
    return ResponseService.success(res, "Scheduler executed", await svc.runTaisysPendingScheduler());
  } catch (err) {
    return ResponseService.error(res, err.message);
  }
};

/** Runs Taisys new device SIM sync scheduler job. */
export const GetTaisysSimStatusAsyncBySchedulerByNewDevice = async (_req, res) => {
  try {
    return ResponseService.success(res, "New device scheduler executed", await svc.runTaisysNewDeviceScheduler());
  } catch (err) {
    return ResponseService.error(res, err.message);
  }
};

/** Rejects a pending Taisys SIM request. */
export const RejectTaisysSimRequest = async (req, res) => {
  try {
    return respond(res, await svc.rejectTaisysSimRequest(req.actor, req.params.req_id));
  } catch (err) {
    return ResponseService.error(res, err.message);
  }
};

/** Lists notification requests for the current user. */
export const GetRequestNotificationTab = async (req, res) => {
  try {
    return ResponseService.success(res, "Notifications fetched", await svc.getRequestNotificationTab(req.actor));
  } catch (err) {
    return ResponseService.error(res, err.message);
  }
};
