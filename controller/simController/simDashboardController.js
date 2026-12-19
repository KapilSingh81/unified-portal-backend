import ResponseService from "../../utils/httpService.js";
import { respond } from "../../utils/portalHelpers.js";
import * as svc from "../../services/simService/simDashboardService.js";

const handle = (fn) => async (req, res) => {
  try {
    return await fn(req, res);
  } catch (err) {
    return ResponseService.error(res, err.message);
  }
};

/** Bucket counts (Inactive / Renewal / Live / Reactivation / Other / All) for one SIM type. */
export const GetSimDashboardCount = handle(async (req, res) =>
  ResponseService.success(res, "SIM dashboard count fetched", await svc.getDashboardCount(req.params.simTypeId, req.actor))
);

/** Paged SIM list for one bucket. `exportAll: true` returns every row (Excel). */
export const GetSimStatusList = handle(async (req, res) =>
  ResponseService.success(
    res,
    "SIM list fetched",
    await svc.getSimList(req.body, req.actor, { exportAll: req.body?.exportAll === true })
  )
);

/** Action + plans available for one ICCID (request popup). */
export const GetSimRequestOptions = handle(async (req, res) =>
  respond(res, await svc.getRequestOptions(req.params.iccid, req.actor))
);

/** Creates an activation / renewal request for one ICCID. */
export const GenerateSimRequest = handle(async (req, res) => respond(res, await svc.generateRequest(req.body, req.actor)));

/** Refreshes a request's status by ticket id. */
export const CheckSimRequestStatus = handle(async (req, res) =>
  respond(res, await svc.checkRequestStatus(req.params.ticketId, req.actor))
);

/** Pulls the latest SIM details from Taisys. */
export const UpdateSimDetail = handle(async (req, res) => respond(res, await svc.updateSimDetail(req.params.iccid, req.actor)));

/** Rejects a pending request and refunds the wallet. */
export const RejectSimRequest = handle(async (req, res) => respond(res, await svc.rejectRequest(req.body?.req_id, req.actor)));
