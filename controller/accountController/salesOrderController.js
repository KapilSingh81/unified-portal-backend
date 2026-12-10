import ResponseService from "../../utils/httpService.js";
import { respond } from "../../utils/portalHelpers.js";
import * as svc from "../../services/accountService/salesOrderService.js";

/** Checks device balance for a company user. */
export const CheckDeviceBalance = async (req, res) => {
  try {
    const targetUserId = req.body.userId || req.body.UserId || req.actor.userId;
    const data = await svc.checkDeviceBalance(targetUserId, req.actor);
    return ResponseService.success(res, "Device balance fetched successfully", data);
  } catch (err) {
    return ResponseService.error(res, err.message);
  }
};

/** Generates a sales order allocation. */
export const GenerateSales = async (req, res) => {
  try {
    return respond(res, await svc.generateSales(req.body, req.actor));
  } catch (err) {
    return ResponseService.error(res, err.message);
  }
};

/** Fetches generated sales orders for a company user. */
export const GetGenerateSales = async (req, res) => {
  try {
    const targetUserId = req.body.userId || req.body.UserId || req.actor.userId;
    const data = await svc.getGenerateSales(targetUserId, req.actor);
    return ResponseService.success(res, "Sales orders fetched successfully", data);
  } catch (err) {
    return ResponseService.error(res, err.message);
  }
};

/** Creates a portal sales order header/request. */
export const CreateSalesOrder = async (req, res) => {
  try {
    return respond(res, await svc.createSalesOrder(req.body, req.actor));
  } catch (err) {
    return ResponseService.error(res, err.message);
  }
};

/** Lists portal sales orders. */
export const SalesOrderList = async (req, res) => {
  try {
    return ResponseService.success(res, "Sales list fetched successfully", await svc.salesOrderList(req.body, req.actor));
  } catch (err) {
    return ResponseService.error(res, err.message);
  }
};

/** Validates a bulk device sales upload spreadsheet. */
export const SalesDeviceUploadValidate = async (req, res) => {
  try {
    if (!req.file) return ResponseService.badRequest(res, "Excel file is required");
    const uploadId = req.query.uploadId || req.body.uploadId;
    return respond(res, await svc.salesDeviceUploadValidate(req.file.buffer, uploadId, req.actor));
  } catch (err) {
    return ResponseService.error(res, err.message);
  }
};

/** Processes a bulk device sales upload spreadsheet. */
export const SalesDeviceUpload = async (req, res) => {
  try {
    if (!req.file) return ResponseService.badRequest(res, "Excel file is required");
    const uploadId = req.query.uploadId || req.body.uploadId;
    return respond(res, await svc.salesDeviceUpload(req.file.buffer, uploadId, req.actor));
  } catch (err) {
    return ResponseService.error(res, err.message);
  }
};

/** Lists uploaded devices for a sales upload batch. */
export const SalesDeviceUploadList = async (req, res) => {
  try {
    return ResponseService.success(res, "Uploaded devices fetched successfully", await svc.salesDeviceUploadList(req.body, req.actor));
  } catch (err) {
    return ResponseService.error(res, err.message);
  }
};

/** Updates shipment docket number for a sales order. */
export const UpdateDocketNumber = async (req, res) => {
  try {
    return respond(res, await svc.updateDocketNumber(req.body, req.actor));
  } catch (err) {
    return ResponseService.error(res, err.message);
  }
};

/** Updates a portal sales order. */
export const UpdateSalesOrder = async (req, res) => {
  try {
    return respond(res, await svc.updateSalesOrder(req.body, req.actor));
  } catch (err) {
    return ResponseService.error(res, err.message);
  }
};

/** Soft-deletes a portal sales order by ID. */
export const DeleteSalesOrderById = async (req, res) => {
  try {
    return respond(res, await svc.deleteSalesOrderById(req.body, req.actor));
  } catch (err) {
    return ResponseService.error(res, err.message);
  }
};
