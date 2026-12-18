import ResponseService from "../../utils/httpService.js";
import { respond } from "../../utils/portalHelpers.js";
import * as svc from "../../services/masterService/vehicleMasterService.js";
import * as vahan from "../../services/masterService/vahanRcService.js";

/** Lists vehicle master records of the actor's company. */
export const getVehicleMasterList = async (req, res) => {
  try {
    return ResponseService.success(res, "Vehicles fetched successfully", await svc.getVehicleList(req.actor, req.query));
  } catch (err) {
    return ResponseService.error(res, err.message);
  }
};

/** Fetches a single vehicle master record. */
export const getVehicleMasterById = async (req, res) => {
  try {
    return respond(res, await svc.getVehicleById(req.actor, req.params.id));
  } catch (err) {
    return ResponseService.error(res, err.message);
  }
};

/** Creates a vehicle master record. */
export const AddVehicleMaster = async (req, res) => {
  try {
    return respond(res, await svc.addVehicle(req.body, req.actor));
  } catch (err) {
    return ResponseService.error(res, err.message);
  }
};

/** Updates a vehicle master record. */
export const UpdateVehicleMaster = async (req, res) => {
  try {
    return respond(res, await svc.updateVehicle(req.body, req.actor));
  } catch (err) {
    return ResponseService.error(res, err.message);
  }
};

/** Soft-deletes a vehicle master record. */
export const DeleteVehicleMaster = async (req, res) => {
  try {
    return respond(res, await svc.deleteVehicle(req.body, req.actor));
  } catch (err) {
    return ResponseService.error(res, err.message);
  }
};

/* ---------- Vahan RC lookup (paid per hit) ---------- */

/** Returns the per-lookup price so the UI can show it before payment. */
export const GetVahanConfig = async (_req, res) => {
  try {
    return respond(res, vahan.getVahanConfig());
  } catch (err) {
    return ResponseService.error(res, err.message);
  }
};

/** Creates a Razorpay order for one RC lookup (or returns a recent/pending paid lookup free). */
export const VahanCreateOrder = async (req, res) => {
  try {
    return respond(res, await vahan.createLookupOrder(req.body, req.actor));
  } catch (err) {
    return ResponseService.error(res, err.message);
  }
};

/** Verifies payment and fetches RC details mapped to vehicle master fields. */
export const VahanVerifyAndFetch = async (req, res) => {
  try {
    return respond(res, await vahan.verifyAndFetch(req.body, req.actor));
  } catch (err) {
    return ResponseService.error(res, err.message);
  }
};
