import ResponseService from "../../utils/httpService.js";
import { respond } from "../../utils/portalHelpers.js";
import * as svc from "../../services/masterService/routeMasterService.js";

/* Registration > Route Master and Mapping Route with Stops */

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

export const GetRouteList = run(svc.listRoutes, "query");
export const GetRouteDDList = run(svc.routeDropdown, "query");
export const GetRoute = run(svc.getRoute, "query");
export const AddRoute = run(svc.addRoute, "body");
export const UpdateRoute = run(svc.updateRoute, "body");
export const DeleteRoute = run(svc.deleteRoute, "body");
export const CreateRouteWithStops = run(svc.createRouteWithStops, "body");
export const UpdateRouteWithStops = run(svc.updateRouteWithStops, "body");
export const GetRouteForEdit = run(svc.getRouteForEdit, "query");
export const GetRouteStops = run(svc.getRouteStops, "query");
export const GetRoutesWithStops = run(svc.listRoutesWithStops, "query");
