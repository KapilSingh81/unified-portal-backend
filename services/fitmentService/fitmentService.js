import { Op } from "sequelize";
import { isUuid } from "../../utils/validate.js";
import { device_activation_request, portal_device_master } from "../../models/index.js";
import { resolveAccessibleUserIds } from "../../middleware/portalAuth.js";
import * as activation from "../deviceService/deviceActivationService.js";
import { findCustomerVehicle } from "../masterService/vehicleMasterService.js";

const VEHICLE_NOT_FOUND = "Vehicle not found in this customer's Vehicle Master. Add it there first.";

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

const positiveId = (value) => Number.isSafeInteger(Number(value)) && Number(value) > 0;
const blank = (value) => value === null || value === undefined || String(value).trim() === "";
const toDay = (value) => {
  const date = new Date(value);
  return Number.isNaN(date.getTime()) ? null : new Date(date.getFullYear(), date.getMonth(), date.getDate());
};

/** Validates the create-fitment form. Returns an error message, or null when valid. */
function validateFitment(body) {
  const required = [
    ["fk_state_id", "State"], ["fk_rto_id", "RTO"],
    ["fk_state_backend_map", "Backend"], ["fk_registration_type", "Registration Type"],
  ];
  for (const [key, label] of required) {
    if (!positiveId(body[key])) return `${label} is required`;
  }
  if (!/^[A-Z0-9]{6,12}$/.test(String(body.vehicle_no ?? ""))) return "Enter a valid Vehicle No. (6-12 letters/digits)";
  if (!blank(body.permit_holder_mobile) && !/^[6-9]\d{9}$/.test(String(body.permit_holder_mobile))) {
    return "Mobile Number must be 10 digits";
  }
  if (!blank(body.permit_holder_aadhar) && !/^\d{12}$/.test(String(body.permit_holder_aadhar))) {
    return "Aadhaar No. must be 12 digits";
  }
  const year = Number(body.vehicle_mfg_year);
  if (!blank(body.vehicle_mfg_year) && (!Number.isInteger(year) || year < 1980 || year > new Date().getFullYear())) {
    return `Registration Year must be between 1980 and ${new Date().getFullYear()}`;
  }
  const panic = Number(body.panic_count);
  if (!blank(body.panic_count) && (!Number.isInteger(panic) || panic < 0 || panic > 10)) {
    return "Panic Button Count must be between 0 and 10";
  }
  const dates = {};
  for (const [key, label] of [
    ["Installation_date", "Installation Date"], ["calibration_date", "Calibration Date"],
    ["recalibration", "Recalibration Date"], ["invoice_date", "Invoice Date"],
  ]) {
    if (blank(body[key])) continue;
    dates[key] = toDay(body[key]);
    if (!dates[key]) return `${label} is not a valid date`;
  }
  const today = toDay(new Date());
  if (dates.Installation_date > today) return "Installation Date cannot be in the future";
  if (dates.calibration_date && dates.Installation_date && dates.calibration_date < dates.Installation_date) {
    return "Calibration Date cannot be before Installation Date";
  }
  const start = dates.calibration_date || dates.Installation_date;
  if (dates.recalibration && start && dates.recalibration <= start) {
    return "Recalibration Date must be after Calibration/Installation Date";
  }
  return null;
}

export async function save(body, actor) {
  if (!isUuid(body.customer_id)) return { status: 400, message: "Please select Customer first" };
  const imei = String(body.device_imei ?? "").trim();
  if (!/^\d{15}$/.test(imei) || blank(body.vehicle_no)) {
    return { status: 400, message: "IMEI and vehicle number are required" };
  }
  body = {
    ...body,
    vehicle_no: String(body.vehicle_no).replace(/[\s-]/g, "").toUpperCase(),
    vehicle_chassis_no: blank(body.vehicle_chassis_no) ? null : String(body.vehicle_chassis_no).trim().toUpperCase(),
    vehicle_engine_no: blank(body.vehicle_engine_no) ? null : String(body.vehicle_engine_no).trim().toUpperCase(),
  };
  const invalid = validateFitment(body);
  if (invalid) return { status: 400, message: invalid };
  const device = await scopedDevice({ imei, user_id: body.customer_id }, actor);
  if (!device) return { status: 404, message: "Device not found for the selected customer" };
  const vehicle = await findCustomerVehicle(device.company_id, device.user_id, body.vehicle_no);
  if (!vehicle) return { status: 400, message: VEHICLE_NOT_FOUND };
  const existing = await device_activation_request.findOne({ where: { fk_device_id: device.device_id }, raw: true });
  if (existing) return { status: 409, message: "Fitment already exists for this device" };
  return activation.addActivationInfo({ ...body, vehicle_no: vehicle.reg_no, device_imei: imei, user_id: device.user_id, fk_owner_id: device.user_id, company_id: device.company_id }, actor);
}

export async function change(action, body, actor) {
  const id = Number(body.fk_ar_id);
  if (!Number.isSafeInteger(id) || id < 1) return { status: 400, message: "Invalid fitment record" };
  const request = await device_activation_request.findOne({ where: {
    id, ...(actor.isSuperAdmin ? {} : { company_id: actor.companyId }),
  }, raw: true });
  const device = request && await scopedDevice({ device_id: request.fk_device_id }, actor);
  if (!device) return { status: 404, message: "Fitment record not found" };
  if (action === "edit" && body.vehicle_no !== undefined && String(body.vehicle_no).trim() !== request.vehicle_no) {
    const vehicle = await findCustomerVehicle(device.company_id, request.user_id, body.vehicle_no);
    if (!vehicle) return { status: 400, message: VEHICLE_NOT_FOUND };
    body = { ...body, vehicle_no: vehicle.reg_no };
  }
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
