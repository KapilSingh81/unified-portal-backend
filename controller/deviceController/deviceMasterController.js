import ResponseService from "../../utils/httpService.js";
import { respond } from "../../utils/portalHelpers.js";
import * as svc from "../../services/deviceService/deviceMasterService.js";
import { updateSimDetailsByIccid } from "../../utils/taisysClient.js";

/** Lists portal devices. */
export const GetDeviceList = async (req, res) => {
  try {
    return ResponseService.success(res, "Devices fetched successfully", await svc.getDeviceList(req.body, req.actor));
  } catch (err) {
    return ResponseService.error(res, err.message);
  }
};

/** Validates a device inventory Excel upload before import. */
export const VerifyUploadDeviceData = async (req, res) => {
  try {
    if (!req.file) return ResponseService.badRequest(res, "File is required");
    const params = { ...req.query, ...req.body };
    return respond(res, await svc.verifyUploadDeviceData(req.file.buffer, params, req.actor));
  } catch (err) {
    return ResponseService.error(res, err.message);
  }
};

/** Imports devices from a validated Excel upload. */
export const UploadDeviceData = async (req, res) => {
  try {
    if (!req.file) return ResponseService.badRequest(res, "File is required");
    const params = { ...req.query, ...req.body };
    return respond(res, await svc.uploadDeviceData(req.file.buffer, params, req.actor));
  } catch (err) {
    return ResponseService.error(res, err.message);
  }
};

/** Adds a single portal device. */
export const AddDevice = async (req, res) => {
  try {
    return respond(res, await svc.addDevice(req.body, req.actor));
  } catch (err) {
    return ResponseService.error(res, err.message);
  }
};

/** Updates a portal device. */
export const UpdateDevice = async (req, res) => {
  try {
    return respond(res, await svc.updateDevice(req.body, req.actor));
  } catch (err) {
    return ResponseService.error(res, err.message);
  }
};

/** Lists device SIM status (v1). */
export const GetDeviceSimStatusList = async (req, res) => {
  try {
    return ResponseService.success(res, "Device SIM status fetched", await svc.getDeviceSimStatusList({ ...req.body, isV2: false }, req.actor));
  } catch (err) {
    return ResponseService.error(res, err.message);
  }
};

/** Lists device SIM status (v2). */
export const GetDeviceSimStatusListV2 = async (req, res) => {
  try {
    return ResponseService.success(res, "Device SIM status V2 fetched", await svc.getDeviceSimStatusList({ ...req.body, isV2: true }, req.actor));
  } catch (err) {
    return ResponseService.error(res, err.message);
  }
};

/** Syncs SIM details by ICCID via external SIM provider. */
export const ModifySimInformation = async (req, res) => {
  try {
    const iccid = req.query.iccid || req.body.iccid;
    const data = await updateSimDetailsByIccid(iccid);
    return ResponseService.success(res, "SIM details synced", data);
  } catch (err) {
    return ResponseService.error(res, err.message);
  }
};

/** Lists user device inventory (standard). */
export const GetUserDeviceInventory = async (req, res) => {
  try {
    return ResponseService.success(res, "User device inventory fetched", await svc.getUserDeviceInventory(req.body, req.actor, false));
  } catch (err) {
    return ResponseService.error(res, err.message);
  }
};

/** Lists all user device inventory. */
export const GetUserDeviceInventoryAll = async (req, res) => {
  try {
    return ResponseService.success(res, "All user device inventory fetched", await svc.getUserDeviceInventory(req.body, req.actor, true));
  } catch (err) {
    return ResponseService.error(res, err.message);
  }
};

/** Lists devices scoped by user hierarchy. */
export const GetDeviceListByUserHierarchy = async (req, res) => {
  try {
    return ResponseService.success(res, "User-scoped device list fetched", await svc.getDeviceListByUserHierarchy(req.body, req.actor));
  } catch (err) {
    return ResponseService.error(res, err.message);
  }
};

/** Transfers devices between company user accounts. */
export const DeviceTransfer = async (req, res) => {
  try {
    return respond(res, await svc.deviceTransfer(req.body, req.actor));
  } catch (err) {
    return ResponseService.error(res, err.message);
  }
};

/** Soft-deletes a portal device. */
export const DeleteDevice = async (req, res) => {
  try {
    return respond(res, await svc.deviceDelete(req.body, req.actor));
  } catch (err) {
    return ResponseService.error(res, err.message);
  }
};

/** Unlinks a device from a customer/vehicle. */
export const UnlinkDevice = async (req, res) => {
  try {
    return respond(res, await svc.deviceUnlink(req.body, req.actor));
  } catch (err) {
    return ResponseService.error(res, err.message);
  }
};

/** Updates SIM provider metadata on a device. */
export const UpdateSimProvider = async (req, res) => {
  try {
    return respond(res, await svc.simProviderUpdate(req.body));
  } catch (err) {
    return ResponseService.error(res, err.message);
  }
};

/** Removes device record data completely or archives deletion log. */
export const RemoveDeviceData = async (req, res) => {
  try {
    return respond(res, await svc.removeDeviceData(req.body.device_id, req.actor));
  } catch (err) {
    return ResponseService.error(res, err.message);
  }
};

/** Validates single device unlink eligibility. */
export const ValidateUnlinkDevice = async (req, res) => {
  try {
    return respond(res, await svc.deviceUnlinkValidate(req.body, req.actor));
  } catch (err) {
    return ResponseService.error(res, err.message);
  }
};

/** Validates bulk device unlink eligibility. */
export const ValidateUnlinkDeviceBulk = async (req, res) => {
  try {
    return respond(res, await svc.deviceUnlinkValidateBulk(req.body, req.actor));
  } catch (err) {
    return ResponseService.error(res, err.message);
  }
};

/** Executes bulk device unlink. */
export const UnlinkDeviceBulk = async (req, res) => {
  try {
    return respond(res, await svc.deviceUnlinkBulk(req.body, req.actor));
  } catch (err) {
    return ResponseService.error(res, err.message);
  }
};
