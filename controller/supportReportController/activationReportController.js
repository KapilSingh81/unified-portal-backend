import ResponseService from "../../utils/httpService.js";
import { respond } from "../../utils/portalHelpers.js";
import * as svc from "../../services/supportReportService/activationReportService.js";

/** User-wise payment collection summary report. */
export const UserWiseCollection = async (req, res) => {
  try {
    return ResponseService.success(res, "User-wise collection fetched", await svc.userWiseCollection(req.body, req.actor));
  } catch (err) {
    return ResponseService.error(res, err.message);
  }
};

/** Payment history report for a given request ID. */
export const PaymentHistoryDataViaRequestId = async (req, res) => {
  try {
    return ResponseService.success(res, "Payment history fetched", await svc.paymentHistoryByRequestId(req.body, req.actor));
  } catch (err) {
    return ResponseService.error(res, err.message);
  }
};

/** Device activation report (v1). */
export const ActivationReport = async (req, res) => {
  try {
    return ResponseService.success(res, "Activation report fetched", await svc.activationReport(req.body, req.actor, false));
  } catch (err) {
    return ResponseService.error(res, err.message);
  }
};

/** Device activation report (v2). */
export const ActivationReportV2 = async (req, res) => {
  try {
    return ResponseService.success(res, "Activation report V2 fetched", await svc.activationReport(req.body, req.actor, true));
  } catch (err) {
    return ResponseService.error(res, err.message);
  }
};

/** Device activation notification report. */
export const ActivationNotificationReport = async (req, res) => {
  try {
    return respond(res, await svc.activationNotificationReport(req.body, req.actor));
  } catch (err) {
    return ResponseService.error(res, err.message);
  }
};

/** Bulk device/SIM details lookup by IMEI list. */
export const GetImeiDetailsInBulk = async (req, res) => {
  try {
    return respond(res, await svc.getBulkImeiDetails(req.body, req.actor));
  } catch (err) {
    return ResponseService.error(res, err.message);
  }
};

/** Comprehensive device activation & telemetry report by IMEI array. */
export const GetDeviceDataReportByImeis = async (req, res) => {
  try {
    const imeis = Array.isArray(req.body) ? req.body : req.body?.imeis || [];
    return respond(res, await svc.getDeviceDataReportByImeis(imeis, req.actor));
  } catch (err) {
    return ResponseService.error(res, err.message);
  }
};
