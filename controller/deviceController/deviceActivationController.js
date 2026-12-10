import ResponseService from "../../utils/httpService.js";
import { respond } from "../../utils/portalHelpers.js";
import * as svc from "../../services/deviceService/deviceActivationService.js";

/** Lists vehicle/device registration types. */
export const GetRegistrationTypeList = async (_req, res) => {
  try {
    return ResponseService.success(res, "Registration types fetched", await svc.getRegistrationTypeList());
  } catch (err) {
    return ResponseService.error(res, err.message);
  }
};

/** Creates a device activation request entry. */
export const AddActivationInfo = async (req, res) => {
  try {
    return respond(res, await svc.addActivationInfo(req.body, req.actor));
  } catch (err) {
    return ResponseService.error(res, err.message);
  }
};

/** Fetches device activation info details. */
export const GetActivationInfo = async (req, res) => {
  try {
    return respond(res, await svc.getActivationInfo(req.body, req.actor));
  } catch (err) {
    return ResponseService.error(res, err.message);
  }
};

/** Lists device activation requests for the current user hierarchy. */
export const ActivationRequestList = async (req, res) => {
  try {
    const data = await svc.activationRequestList(req.body, req.actor);
    return ResponseService.success(res, "Activation requests fetched", data);
  } catch (err) {
    return ResponseService.error(res, err.message);
  }
};

/** Updates MIS details for an activation request. */
export const UpdateMisDetail = async (req, res) => {
  try {
    return respond(res, await svc.updateMisDetail(req.body));
  } catch (err) {
    return ResponseService.error(res, err.message);
  }
};

/** Uploads/updates vehicle fitment certificates for an activation request. */
export const UploadVehicleCertificate = async (req, res) => {
  try {
    return respond(res, await svc.vehicleCertificateUpload(req.body));
  } catch (err) {
    return ResponseService.error(res, err.message);
  }
};

/** Updates SIM details associated with an activation request. */
export const UpdateSimDetail = async (req, res) => {
  try {
    return respond(res, await svc.updateSimDetail(req.body));
  } catch (err) {
    return ResponseService.error(res, err.message);
  }
};

/** Updates activation request processing status. */
export const UpdateArRequestStatus = async (req, res) => {
  try {
    return respond(res, await svc.updateArRequestStatus(req.body));
  } catch (err) {
    return ResponseService.error(res, err.message);
  }
};

/** Deletes a vehicle activation request. */
export const DeleteArRequest = async (req, res) => {
  try {
    return respond(res, await svc.vehicleArRequestDelete(req.body.ar_request_id, req.actor));
  } catch (err) {
    return ResponseService.error(res, err.message);
  }
};
