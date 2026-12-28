import { respond } from "../../utils/portalHelpers.js";
import * as dl from "../../services/masterService/driverDlService.js";
import { asOwner } from "../../middleware/portalAuth.js";
import { allowedCustomer, isStaffForOwner } from "../../services/masterService/vehicleMasterService.js";
import Response from "../../utils/httpService.js";
import * as service from "../../services/masterService/driverMasterService.js";

export const handleDriver = action => async (req, res) => {
  const { body, query } = req;
  const actor = { ...req.actor };
  if (!actor.companyId || !actor.userId) return Response.forbidden(res, "Company context required");
  try {
    actor.customerId = await allowedCustomer(asOwner(actor), (action === "list" || action === "detail") ? query.user_id : body?.user_id);
    if (!actor.customerId) return Response.badRequest(res, "Please select a valid customer");
    actor.customerIsStaff = await isStaffForOwner(actor.customerId);
    if (action === "list") return Response.success(res, "Drivers fetched", await service.listDrivers(actor, query));
    const id = Number(action === "detail" ? query.pk_driver_id : body?.pk_driver_id);
    if (action !== "add" && (!Number.isSafeInteger(id) || id < 1 || id > 2147483647))
      return Response.badRequest(res, "Invalid driver ID");
    if (action === "detail") {
      const row = await service.getDriver(actor, id);
      return row ? Response.success(res, "Driver fetched", row) : Response.notFound(res, "Driver not found");
    }
    const { data, error } = action === "delete" ? { data: null } : service.validateDriver(body);
    if (error) return Response.badRequest(res, error);
    if (action === "add") {
      const row = await service.addDriver(actor, data);
      return Response.success(res, "Driver created", { pk_driver_id: row.pk_driver_id }, 201);
    }
    const [count] = await service.changeDriver(actor, id, data);
    if (!count) return Response.notFound(res, "Driver not found");
    return Response.success(res, data ? "Driver updated" : "Driver deleted");
  } catch (err) {
    if (err.name === "SequelizeUniqueConstraintError" || [2601, 2627].includes(err.original?.number))
      return Response.conflict(res, "This driving licence is already registered");
    return Response.internal(res, "Unable to " + action + " driver");
  }
};

export const licenceLookup = action => async (req, res) => {
  try {
    if (!req.actor.companyId) return Response.forbidden(res, "Company context required");
    return respond(res, await dl[action](req.body || {}, req.actor));
  } catch {
    return Response.internal(res, "Licence lookup unavailable. Check payment status before retrying.");
  }
};
