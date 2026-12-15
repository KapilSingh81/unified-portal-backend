import ResponseService from "../../utils/httpService.js";
import { respond } from "../../utils/portalHelpers.js";
import * as svc from "../../services/deviceService/customerDeviceService.js";

/** Fetches customer device detail (v1). */
export const GetDeviceDetail = async (req, res) => {
  try {
    return respond(res, await svc.getCustomerDeviceDetail(req.actor, req.params.imei));
  } catch (err) {
    return ResponseService.error(res, err.message);
  }
};

/** Fetches customer device detail (v2). */
export const GetDeviceDetailV2 = async (req, res) => {
  try {
    const data = await svc.getCustomerDeviceDetailV2(req.actor, req.params.imei);
    return ResponseService.success(res, "Device details V2 fetched", data);
  } catch (err) {
    return ResponseService.error(res, err.message);
  }
};
