import { parseDeviceUploadOptions } from "../../models/device/deviceUploadDto.js";
import XLSX from "xlsx";
import ResponseService from "../../utils/httpService.js";
import { respond } from "../../utils/portalHelpers.js";
import * as svc from "../../services/deviceService/deviceMasterService.js";

/** Lists portal devices. */
export const GetDeviceList = async (req, res) => {
  try {
    return ResponseService.success(res, "Devices fetched successfully", await svc.getDeviceList(req.body, req.actor));
  } catch (err) {
    return ResponseService.error(res, err.message);
  }
};

export const ExportDeviceList = async (req, res) => {
  try {
    const { Data } = await svc.getDeviceList(req.body, req.actor, { exportAll: true });
    const headers = ["S.No.","Device Make","Device Model","UID","IMEI","ICCID","Backend Name","SIM Provider","Device Status"];
    const includeVahanSerial = req.body?.IncludeVahanSerial === true;
    if (includeVahanSerial) headers.splice(7, 0, "Vahan S.No.");
    const rows = Data.map((d, i) => [
      i + 1, d.device_make_name, d.device_model_name, d.uid, d.imei, d.iccid,
      d.BackendName, ...(includeVahanSerial ? [d.device_sno] : []), d.integrator_name || d.first_tsp, d.device_stage,
    ]);
    const book = XLSX.utils.book_new();
    XLSX.utils.book_append_sheet(book, XLSX.utils.aoa_to_sheet([headers, ...rows]), "Devices");
    return res.attachment("device-list.xlsx").send(XLSX.write(book, { type: "buffer", bookType: "xlsx" }));
  } catch (err) {
    return ResponseService.error(res, err.message);
  }
};
export const SingleUploadDevice = async (req, res) => {
  try {
    const options = parseDeviceUploadOptions(req.body);
    if (!options || !(await svc.validateDeviceUploadOptions(options))) {
      return ResponseService.badRequest(res, "Select a valid device make, model, SIM type and backend");
    }
    return respond(res, await svc.singleUploadDevice(req.body, options, req.actor));
  } catch (err) {
    return ResponseService.error(res, err.message);
  }
};
export const UpdateStockDevice = async (req, res) => {
  try {
    const options = parseDeviceUploadOptions(req.body);
    if (!options || !(await svc.validateDeviceUploadOptions(options))) {
      return ResponseService.badRequest(res, "Select a valid device make, model, SIM type and backend");
    }
    return respond(res, await svc.changeStockDevice(req.body, req.actor, options));
  } catch (err) {
    return ResponseService.error(res, err.message);
  }
};

export const SetStockDeviceStatus = async (req, res) => {
  try {
    return respond(res, await svc.setStockDeviceStatus(req.body, req.actor));
  } catch (err) {
    return ResponseService.error(res, err.message);
  }
};

export const DeleteStockDevice = async (req, res) => {
  try {
    return respond(res, await svc.changeStockDevice(req.body, req.actor));
  } catch (err) {
    return ResponseService.error(res, err.message);
  }
};

/** Validates a device inventory Excel upload before import. */
export const VerifyUploadDeviceData = async (req, res) => {
  try {
    if (!req.file) return ResponseService.badRequest(res, "File is required");
    const params = { ...req.query, ...req.body };
    const options = parseDeviceUploadOptions(params);
    if (!options || !(await svc.validateDeviceUploadOptions(options))) {
      return ResponseService.badRequest(res, "Select a valid device make, model, SIM type and backend");
    }
    return respond(res, await svc.verifyUploadDeviceData(req.file.buffer, params, req.actor));
  } catch (err) {
    return ResponseService.error(res, err.message);
  }
};

/** Imports devices from a validated Excel upload. */
export const BulkUploadDevice = async (req, res) => {
  try {
    if (!req.file) return ResponseService.badRequest(res, "File is required");
    const params = { ...req.query, ...req.body };
    const options = parseDeviceUploadOptions(params);
    if (!options || !(await svc.validateDeviceUploadOptions(options))) {
      return ResponseService.badRequest(res, "Select a valid device make, model, SIM type and backend");
    }
    return respond(res, await svc.bulkUploadDevice(req.file.buffer, params, req.actor));
  } catch (err) {
    return ResponseService.error(res, err.message);
  }
};
