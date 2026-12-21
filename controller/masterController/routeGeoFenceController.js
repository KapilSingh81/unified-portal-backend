import ResponseService from "../../utils/httpService.js";
import { respond } from "../../utils/portalHelpers.js";
import * as svc from "../../services/masterService/routeGeoFenceService.js";

/* Registration > Add Geo Fence */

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

export const GetGeoFenceList = run(svc.listGeoFences, "query");
export const GetGeoFence = run(svc.getGeoFence, "query");
export const AddGeoFence = run(svc.addGeoFence, "body");
export const UpdateGeoFence = run(svc.updateGeoFence, "body");
export const DeleteGeoFence = run(svc.deleteGeoFence, "body");
