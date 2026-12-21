import ResponseService from "../../utils/httpService.js";
import { respond } from "../../utils/portalHelpers.js";
import * as svc from "../../services/masterService/routeFencingService.js";

/* Registration > Route Fencing */

/** Runs a service call and maps its `{ status, message, data }` result. */
const run = (fn, from) => async (req, res) => {
  try {
    if (!req.actor?.companyId || !req.actor?.userId) return ResponseService.forbidden(res, "Company context required");
    return from === "query" ? respond(res, await fn(req.actor, req.query)) : respond(res, await fn(req.body || {}, req.actor));
  } catch (err) {
    if (err.name === "SequelizeUniqueConstraintError" || [2601, 2627].includes(err.original?.number))
      return ResponseService.conflict(res, "Record already exists");
    console.error(err);
    return ResponseService.internal(res, "Unable to process request");
  }
};

export const GetRouteFenceList = run(svc.listRouteFences, "query");
export const GetRouteFence = run(svc.getRouteFence, "query");
export const AddRouteFence = run(svc.addRouteFence, "body");
export const UpdateRouteFence = run(svc.updateRouteFence, "body");
export const DeleteRouteFence = run(svc.deleteRouteFence, "body");
