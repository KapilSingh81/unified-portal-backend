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


export const DelinkAssignedInventory = async (req, res) => {
  try {
    return respond(res, await svc.delinkAssignedInventory(req.body, req.actor));
  } catch (err) {
    if (err.status === 409) return ResponseService.conflict(res, err.message);
    return ResponseService.error(res, err.message);
  }
};
