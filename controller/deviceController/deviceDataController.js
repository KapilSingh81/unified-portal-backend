import ResponseService from "../../utils/httpService.js";
import { respond } from "../../utils/portalHelpers.js";
import * as svc from "../../services/deviceService/deviceDataService.js";

/** Syncs/updates device activation & telemetry data by IMEI. */
export const UpdateActivationData = async (req, res) => {
  try {
    return respond(res, await svc.updateActivationData(req.query.imei || req.body.imei));
  } catch (err) {
    return ResponseService.error(res, err.message);
  }
};

/** Queries external SIM information (v1). */
export const SimInformationV1 = async (req, res) => {
  try {
    return respond(res, await svc.simInformationExternal(req.query.iccid || req.body.iccid, "v1"));
  } catch (err) {
    return ResponseService.error(res, err.message);
  }
};

/** Queries external SIM information (v2). */
export const SimInformationV2 = async (req, res) => {
  try {
    return respond(res, await svc.simInformationExternal(req.query.iccid || req.body.iccid, "v2"));
  } catch (err) {
    return ResponseService.error(res, err.message);
  }
};

/** Lists device order master data. */
export const GetDeviceOrderDataList = async (req, res) => {
  try {
    return ResponseService.success(res, "Device order data list fetched", await svc.getDeviceOrderDataList(req.body, req.actor));
  } catch (err) {
    return ResponseService.error(res, err.message);
  }
};

/** Lists device order line sub-data. */
export const GetDeviceOrderSubDataList = async (req, res) => {
  try {
    return ResponseService.success(res, "Device order sub data fetched", await svc.getDeviceOrderSubDataList(req.body, req.actor));
  } catch (err) {
    return ResponseService.error(res, err.message);
  }
};

/** Fetches raw telemetry packets for a device. */
export const GetDeviceRawData = async (req, res) => {
  try {
    return respond(res, await svc.getDeviceRawData(req.body));
  } catch (err) {
    return ResponseService.error(res, err.message);
  }
};

/** Searches devices/records across portal tables. */
export const DeviceSearch = async (req, res) => {
  try {
    return respond(res, await svc.deviceSearch(req.body, req.actor));
  } catch (err) {
    return ResponseService.error(res, err.message);
  }
};
