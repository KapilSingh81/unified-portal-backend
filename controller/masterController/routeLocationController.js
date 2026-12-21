import ResponseService from "../../utils/httpService.js";
import { respond } from "../../utils/portalHelpers.js";
import * as svc from "../../services/masterService/routeLocationService.js";

/* Registration > Add Location */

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

export const GetStopTypeList = run(svc.getStopTypes, "query");
export const GetLocationList = run(svc.listLocations, "query");
export const GetLocationDDList = run(svc.locationDropdown, "query");
export const GetLocation = run(svc.getLocation, "query");
export const AddLocation = run(svc.addLocation, "body");
export const UpdateLocation = run(svc.updateLocation, "body");
export const UpdateLocationGeo = run(svc.updateLocationGeo, "body");
export const DeleteLocation = run(svc.deleteLocation, "body");
