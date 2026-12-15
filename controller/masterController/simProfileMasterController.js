import ResponseService from "../../utils/httpService.js";
import { respond } from "../../utils/portalHelpers.js";
import * as svc from "../../services/masterService/simProfileMasterService.js";

/** Lists SIM profile master records. */
export const GetAllSimProfileService = async (req, res) => {
  try {
    return ResponseService.success(res, "SIM profiles fetched successfully", await svc.getMasterSimProfileList(req.query));
  } catch (err) {
    return ResponseService.error(res, err.message);
  }
};

/** Fetches a single SIM profile master record by ID. */
export const GetSimProfileById = async (req, res) => {
  try {
    const row = await svc.getMasterSimProfileById(req.params.id);
    if (!row) return ResponseService.notFound(res, "SIM profile not found");
    return ResponseService.success(res, "SIM profile fetched successfully", row);
  } catch (err) {
    return ResponseService.error(res, err.message);
  }
};

/** Creates a SIM profile master record. */
export const CreateSimProfileMaster = async (req, res) => {
  try {
    return respond(res, await svc.createMasterSimProfile(req.body, req.actor.userId));
  } catch (err) {
    return ResponseService.error(res, err.message);
  }
};

/** Updates a SIM profile master record. */
export const UpdateSimProfileMaster = async (req, res) => {
  try {
    return respond(res, await svc.updateMasterSimProfile(req.body, req.actor.userId));
  } catch (err) {
    return ResponseService.error(res, err.message);
  }
};

/** Soft-deletes a SIM profile master record. */
export const DeleteSimProfileMaster = async (req, res) => {
  try {
    return respond(res, await svc.deleteMasterSimProfile(req.query.id || req.params.id, req.actor.userId));
  } catch (err) {
    return ResponseService.error(res, err.message);
  }
};
