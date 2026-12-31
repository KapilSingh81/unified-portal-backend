import { Op, QueryTypes } from "sequelize";
import { sequelize } from "../../config/db.config.js";
import { isUuid } from "../../utils/validate.js";
import { device_activation_request, portal_device_master } from "../../models/index.js";
import { user_profile } from "../../models/account/userProfileModel.js";
import { getLiveData } from "../trackingService/liveDataService.js";
import { customerDeviceValidityModel } from "../../models/customerDeviceValidityModel.js";
import { asFitmentOwner, resolveAccessibleUserIds } from "../../middleware/portalAuth.js";
import { markActivated } from "../../utils/activationStart.js";
import { getNowIstStr } from "../../controller/durationController.js";
import { getActivationPlan } from "../accountService/renewalService.js";
import * as activation from "../deviceService/deviceActivationService.js";
import { syncOverspeedAlert } from "../alertService/alertSettingService.js";
import { findCustomerVehicle } from "../masterService/vehicleMasterService.js";

const VEHICLE_NOT_FOUND = "Vehicle not found in this customer's Vehicle Master. Add it there first.";

export const list = (filters, actor, options) => activation.activationRequestList(filters, asFitmentOwner(actor), options);

async function scopedDevice(where, actor) {
  const users = await resolveAccessibleUserIds(asFitmentOwner(actor));
  if (!actor.isAdmin && !users?.length) return null;
  return portal_device_master.findOne({ where: {
    ...where, is_deleted: false,
    ...(actor.isSuperAdmin ? {} : { company_id: actor.companyId }),
    // Op.and: `where` may already have a user_id (the selected customer), which must stay
    ...(actor.isAdmin ? {} : { [Op.and]: [{ user_id: { [Op.in]: users } }] }),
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

/** The device got another vehicle (or none), so the speed limit may differ. The fitment is saved already and stays saved. */
async function syncAlert(device, actor) {
  try {
    await sequelize.transaction((transaction) =>
      syncOverspeedAlert({ userId: device.user_id, imei: device.imei, actorId: actor.userId, transaction }));
  } catch (err) {
    console.error("overspeed alert not updated:", err.message);
  }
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
  const result = await activation.addActivationInfo({ ...body, vehicle_no: vehicle.reg_no, device_imei: imei, user_id: device.user_id, fk_owner_id: device.user_id, company_id: device.company_id }, actor);
  if (result.status < 300) await syncAlert(device, actor);
  return result;
}

/** What the certificate needs beside the list row: last GPS packet of this device only, and the company logo. */
export async function certificateInfo(body, actor) {
  const id = Number(body.fk_ar_id);
  if (!Number.isSafeInteger(id) || id < 1) return { status: 400, message: "Invalid fitment record" };
  const request = await device_activation_request.findOne({ where: {
    id, ...(actor.isSuperAdmin ? {} : { company_id: actor.companyId }),
  }, raw: true });
  const device = request && await scopedDevice({ device_id: request.fk_device_id }, actor);
  if (!device) return { status: 404, message: "Fitment record not found" };

  const { devices } = await getLiveData({ userIds: [device.user_id] });
  const packet = devices.find((d) => d.Device.DeviceImei === String(device.imei))?.Eventdata;
  const gps = packet ? {
    Latitude: packet.Latitude, Longitude: packet.Longitude, GpsStatus: packet.GpsStatus,
    GpsTimestamp: packet.GpsTimestamp, Location: packet.Location,
  } : null;

  // Logo of the login user; for a Technician that of its Manufacturer
  const sameCompany = String(device.company_id).toLowerCase() === String(actor.companyId).toLowerCase();
  const profile = sameCompany
    ? await user_profile.findOne({ where: { user_id: actor.fitmentOwnerId }, attributes: ["profile_image_path"], raw: true })
    : null;
  return { status: 200, message: "Certificate details fetched", data: { gps, logo_path: profile?.profile_image_path ?? null } };
}

export async function change(action, body, actor) {
  const id = Number(body.fk_ar_id);
  if (!Number.isSafeInteger(id) || id < 1) return { status: 400, message: "Invalid fitment record" };
  const request = await device_activation_request.findOne({ where: {
    id, ...(actor.isSuperAdmin ? {} : { company_id: actor.companyId }),
  }, raw: true });
  const device = request && await scopedDevice({ device_id: request.fk_device_id }, actor);
  if (!device) return { status: 404, message: "Fitment record not found" };
  let vehicleChanged = action === "delete";
  if (action === "edit" && body.vehicle_no !== undefined && String(body.vehicle_no).trim() !== request.vehicle_no) {
    const vehicle = await findCustomerVehicle(device.company_id, request.user_id, body.vehicle_no);
    if (!vehicle) return { status: 400, message: VEHICLE_NOT_FOUND };
    body = { ...body, vehicle_no: vehicle.reg_no };
    vehicleChanged = true;
  }
  const dto = { ...body, fk_ar_id: id, iccid: device.iccid };
  const result = await {
    edit: () => activation.addActivationInfo({ ...dto, device_imei: device.imei, fk_device_id: device.device_id }, actor),
    mis: () => activation.updateMisDetail(dto),
    sim: () => activation.updateSimDetail(dto),
    status: () => activation.updateArRequestStatus(dto),
    certificate: () => activation.vehicleCertificateUpload(dto),
    delete: () => activation.vehicleArRequestDelete(id, actor),
    activate: () => activate(device),
    activationPlan: async () => {
      const plan = await getActivationPlan(device);
      return { status: 200, message: plan.error ?? "Ordered plan", data: plan };
    },
  }[action]();
  if (vehicleChanged && result.status < 300) await syncAlert(device, actor);
  return result;
}

const ACTIVATION = 1; // customer_device_validity.current_point_type; a renewal saves 2

/**
 * First activation of a device, once in its life: it starts today, for the plan the customer ordered, and live tracking
 * shows the device from then on. Later validity comes only from the customer's renewal (renewalService).
 */
async function activate(device) {
  const { error, valid_from: fromDate, valid_to: toDate } = await getActivationPlan(device);
  if (error) return { status: 400, message: error };

  const saved = await sequelize.transaction(async (transaction) => {
    // Locks the device, so two clicks (or a renewal at the same moment) cannot both save
    await sequelize.query("SELECT device_id FROM portal_device_master WITH (UPDLOCK, ROWLOCK) WHERE device_id = :id",
      { replacements: { id: device.device_id }, type: QueryTypes.SELECT, transaction });
    const current = await customerDeviceValidityModel.findOne({ where: { fk_device_id: device.device_id }, order: [["id", "DESC"]], transaction });
    if (current?.next_recharge_date) return false;
    const values = { current_point_type: ACTIVATION, next_recharge_date: toDate, customer_recharge_date: fromDate, last_update_time: fromDate };
    if (current) await current.update(values, { transaction });
    else await customerDeviceValidityModel.create({ ...values, fk_device_id: device.device_id, creation_time: fromDate }, { transaction });
    await markActivated([device.device_id], getNowIstStr(), transaction);
    return true;
  });
  if (!saved) return { status: 409, message: "Device is already activated. The customer can renew it in Device Orders." };
  return {
    status: 200,
    message: `Activated till ${toDate.split("-").reverse().join("/")}`,
    data: { from_date: fromDate, to_date: toDate },
  };
}
