import XLSX from "xlsx";
import ResponseService from "../../utils/httpService.js";
import { respond } from "../../utils/portalHelpers.js";
import { parseInventoryDashboard } from "../../models/device/inventoryDashboardDto.js";
import * as svc from "../../services/deviceService/inventoryService.js";

/** Company-scoped inventory dashboard metrics. */
export const InventoryDashboard = async (req, res) => {
  try {
    const dto = parseInventoryDashboard(req.body);
    if (!dto) return ResponseService.badRequest(res, "Invalid inventory filters");
    const data = await svc.getInventoryDashboard(dto, req.actor);
    return ResponseService.success(res, "Inventory dashboard fetched", data);
  } catch (err) {
    return ResponseService.error(res, err.message);
  }
};

/** Transfers device/SIM inventory between company user accounts. */
export const TransferInventory = async (req, res) => {
  try {
    return respond(res, await svc.transferInventory(req.body, req.actor));
  } catch (err) {
    return ResponseService.error(res, err.message);
  }
};

/** Transfers inventory between company user accounts by ICCID/IMEI list. */
export const TransferInventoryByList = async (req, res) => {
  try {
    const numbers = req.body?.iccidList || req.body?.numbers || (Array.isArray(req.body) ? req.body : []);
    return respond(
      res,
      await svc.transferByList(
        {
          numbers,
          fromUserId: req.body?.fromUserId || req.params.fromUserId || req.actor.userId,
          toUserId: req.params.toUserId || req.body?.toUserId,
        },
        req.actor
      )
    );
  } catch (err) {
    return ResponseService.error(res, err.message);
  }
};

/** SIM status dashboard summary. */
export const GetSimStatusDashboard = async (req, res) => {
  try {
    const data = await svc.getSimStatusDashboard(req.actor, req.query.sim_type_id);
    return ResponseService.success(res, "SIM status dashboard fetched", data);
  } catch (err) {
    return ResponseService.error(res, err.message);
  }
};

/** Detailed SIM inventory dashboard. */
export const SimInventoryDashboard = async (req, res) => {
  try {
    const data = await svc.simInventoryDashboard(req.body, req.actor);
    return ResponseService.success(res, "SIM inventory dashboard fetched", data);
  } catch (err) {
    return ResponseService.error(res, err.message);
  }
};

/** Validates bulk inventory transfer between company user accounts. */
export const BulkTransferValidate = async (req, res) => {
  try {
    return respond(res, await svc.bulkTransferValidate(req.body, req.actor));
  } catch (err) {
    return ResponseService.error(res, err.message);
  }
};

/** Executes bulk inventory transfer between company user accounts. */
export const BulkTransferExecute = async (req, res) => {
  try {
    return respond(res, await svc.bulkTransferExecute(req.body, req.actor));
  } catch (err) {
    return ResponseService.error(res, err.message);
  }
};

/** Bulk uploads devices by IMEI Excel file. */
export const BulkUploadDeviceByIMEI = async (req, res) => {
  try {
    if (!req.file) return ResponseService.badRequest(res, "File is required");
    const toUserId = req.query.user_id || req.body.user_id || req.query.customer_id || req.body.customer_id || req.actor.userId;
    return respond(res, await svc.bulkUploadDeviceByImei(req.file.buffer, toUserId, req.actor));
  } catch (err) {
    return ResponseService.error(res, err.message);
  }
};

export const ExportInventory = async (req, res) => {
  try {
    const dto = parseInventoryDashboard(req.body);
    if (!dto) return ResponseService.badRequest(res, "Invalid inventory filters");
    const { Data } = await svc.getInventoryDashboard(dto, req.actor, { exportAll: true });
    const headers = ["S.No.", "Device Model", "Backend Name", "UID", "IMEI", "ICCID", "Device Status", "Assigned By", "Assigned To", "Assigned At", "Vahan S.No.", "SIM State"];
    const rows = Data.map((d, i) => [
      i + 1, d.device_model_name, d.BackendName, d.uid, d.imei, d.iccid, d.device_stage,
      d.AssignedByName, d.assigned_by_user_id ? d.OwnerName : null,
      d.assigned_at, d.device_sno, d.card_state || d.card_status,
    ]);
    const workbook = XLSX.utils.book_new();
    XLSX.utils.book_append_sheet(workbook, XLSX.utils.aoa_to_sheet([headers, ...rows]), "Inventory");
    return res.attachment("inventory.xlsx").send(XLSX.write(workbook, { type: "buffer", bookType: "xlsx" }));
  } catch (err) {
    return ResponseService.error(res, err.message);
  }
};
export const TransferAvailableInventory = async (req, res) => {
  try {
    return respond(res, await svc.transferAvailableInventory(req.body, req.actor));
  } catch (err) {
    if (err.status === 409) return ResponseService.conflict(res, err.message);
    return ResponseService.error(res, err.message);
  }
};

export const InventoryTransferChildren = async (req, res) => {
  try {
    const children = await svc.getInventoryTransferChildren(req.actor);
    return ResponseService.success(res, "Child users fetched", children);
  } catch (err) {
    return ResponseService.error(res, err.message);
  }
};
