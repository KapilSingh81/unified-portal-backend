import { Op } from "sequelize";
import { isUuid } from "../../utils/validate.js";
import { device_activation_request, portal_device_master } from "../../models/index.js";
import { resolveAccessibleUserIds } from "../../middleware/portalAuth.js";
import * as activation from "../deviceService/deviceActivationService.js";

export const list = (filters, actor, options) => activation.activationRequestList(filters, actor, options);

async function scopedDevice(where, actor) {
  const users = await resolveAccessibleUserIds(actor);
  if (!actor.isAdmin && !users?.length) return null;
  return portal_device_master.findOne({ where: {
    ...where, is_deleted: false,
    ...(actor.isSuperAdmin ? {} : { company_id: actor.companyId }),
    ...(actor.isAdmin ? {} : { user_id: { [Op.in]: users } }),
  }, raw: true });
}

export async function lookup(body, actor) {
  if (!isUuid(body.customer_id)) return { status: 400, message: "Please select Customer first" };
  const imei = String(body.device_imei ?? "").trim();
  if (!/^\d{15}$/.test(imei)) return { status: 400, message: "Enter a 15-digit IMEI" };
  const device = await scopedDevice({ imei, user_id: body.customer_id }, actor);
  if (!device) return { status: 404, message: "Device not found for the selected customer" };
  return activation.getActivationInfo({ device_imei: imei, user_id: device.user_id }, actor);
}

export async function save(body, actor) {
  if (!isUuid(body.customer_id)) return { status: 400, message: "Please select Customer first" };
  const imei = String(body.device_imei ?? "").trim();
  if (!/^\d{15}$/.test(imei) || !String(body.vehicle_no ?? "").trim()) {
    return { status: 400, message: "IMEI and vehicle number are required" };
  }
  const device = await scopedDevice({ imei, user_id: body.customer_id }, actor);
  if (!device) return { status: 404, message: "Device not found for the selected customer" };
  const existing = await device_activation_request.findOne({ where: { fk_device_id: device.device_id }, raw: true });
  if (existing) return { status: 409, message: "Fitment already exists for this device" };
  return activation.addActivationInfo({ ...body, device_imei: imei, user_id: device.user_id, fk_owner_id: device.user_id, company_id: device.company_id }, actor);
}

export async function change(action, body, actor) {
  const id = Number(body.fk_ar_id);
  if (!Number.isSafeInteger(id) || id < 1) return { status: 400, message: "Invalid fitment record" };
  const request = await device_activation_request.findOne({ where: {
    id, ...(actor.isSuperAdmin ? {} : { company_id: actor.companyId }),
  }, raw: true });
  const device = request && await scopedDevice({ device_id: request.fk_device_id }, actor);
  if (!device) return { status: 404, message: "Fitment record not found" };
  const dto = { ...body, fk_ar_id: id, iccid: device.iccid };
  return {
    edit: () => activation.addActivationInfo({ ...dto, device_imei: device.imei, fk_device_id: device.device_id }, actor),
    mis: () => activation.updateMisDetail(dto),
    sim: () => activation.updateSimDetail(dto),
    status: () => activation.updateArRequestStatus(dto),
    certificate: () => activation.vehicleCertificateUpload(dto),
    delete: () => activation.vehicleArRequestDelete(id, actor),
  }[action]();
}
