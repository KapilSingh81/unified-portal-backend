import { Op } from "sequelize";
import { isUuid } from "../../utils/validate.js";
import { device_activation_request, portal_device_master } from "../../models/index.js";
import { user_profile } from "../../models/account/userProfileModel.js";
import { getLiveData } from "../trackingService/liveDataService.js";
import { customerDeviceValidityModel } from "../../models/customerDeviceValidityModel.js";
import { asFitmentOwner, resolveAccessibleUserIds } from "../../middleware/portalAuth.js";
import * as activation from "../deviceService/deviceActivationService.js";
import { findCustomerVehicle } from "../masterService/vehicleMasterService.js";

const VEHICLE_NOT_FOUND = "Vehicle not found in this customer's Vehicle Master. Add it there first.";

export const list = (filters, actor, options) => activation.activationRequestList(filters, asFitmentOwner(actor), options);

async function scopedDevice(where, actor) {
  const users = await resolveAccessibleUserIds(asFitmentOwner(actor));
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
    activate: () => saveValidity(device, body, POINT_TYPE.ACTIVATION),
    recharge: () => saveValidity(device, body, POINT_TYPE.RECHARGE),
  }[action]();
}

/** customer_device_validity.current_point_type values. */
export const POINT_TYPE = { ACTIVATION: 1, RECHARGE: 2 };

/** Recharge periods in months; CUSTOM takes `to_date` from the request. */
const RECHARGE_PERIODS = { MONTHLY: 1, QUARTERLY: 3, HALF_YEARLY: 6, YEARLY: 12 };
const MAX_CUSTOM_YEARS = 5;

/** Local calendar date as YYYY-MM-DD. */
const ymd = (date) =>
  `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, "0")}-${String(date.getDate()).padStart(2, "0")}`;

/** DATEONLY values may come back as a string or as a Date at UTC midnight. */
const toYmd = (value) => {
  if (!value) return null;
  return value instanceof Date ? value.toISOString().slice(0, 10) : String(value).slice(0, 10);
};

const parseYmd = (value) => {
  const [y, m, d] = String(value).split("-").map(Number);
  return new Date(y, m - 1, d);
};

/** Adds months, clamping to the month's last day (31 Jan + 1 month = 28/29 Feb). */
const addMonths = (from, months) => {
  const date = parseYmd(from);
  const day = date.getDate();
  date.setDate(1);
  date.setMonth(date.getMonth() + months);
  const lastDay = new Date(date.getFullYear(), date.getMonth() + 1, 0).getDate();
  date.setDate(Math.min(day, lastDay));
  return ymd(date);
};

const daysBetween = (from, to) => Math.round((parseYmd(to) - parseYmd(from)) / 86400000);

/**
 * Activates or recharges the device's validity in customer_device_validity.
 * Activation: the device has no validity date yet; starts today.
 * Recharge: the device has a validity date; starts at that date while it is still running, otherwise today.
 */
async function saveValidity(device, body, pointType) {
  const today = ymd(new Date());
  const current = await customerDeviceValidityModel.findOne({
    where: { fk_device_id: device.device_id }, order: [["id", "DESC"]],
  });
  const currentTill = toYmd(current?.next_recharge_date);
  const isActivation = pointType === POINT_TYPE.ACTIVATION;
  if (isActivation && currentTill) return { status: 409, message: "Device is already activated. Use Recharge Now." };
  if (!isActivation && !currentTill) return { status: 400, message: "Device is not activated yet. Use Activate Now." };
  const fromDate = currentTill && currentTill > today ? currentTill : today;

  const period = String(body.period ?? "").toUpperCase();
  let toDate;
  if (period === "CUSTOM") {
    toDate = toYmd(body.to_date);
    if (!toDate || !/^\d{4}-\d{2}-\d{2}$/.test(toDate) || Number.isNaN(parseYmd(toDate).getTime())) {
      return { status: 400, message: "Select a valid To Date" };
    }
    if (toDate <= fromDate) return { status: 400, message: "To Date must be after From Date" };
    if (toDate > addMonths(fromDate, MAX_CUSTOM_YEARS * 12)) {
      return { status: 400, message: `To Date cannot be more than ${MAX_CUSTOM_YEARS} years after From Date` };
    }
  } else if (RECHARGE_PERIODS[period]) {
    toDate = addMonths(fromDate, RECHARGE_PERIODS[period]);
  } else {
    return { status: 400, message: "Select a recharge period" };
  }

  const values = {
    current_point_type: pointType, next_recharge_date: toDate, customer_recharge_date: today, last_update_time: today,
  };
  if (current) {
    await current.update(values);
  } else {
    await customerDeviceValidityModel.create({ ...values, fk_device_id: device.device_id, creation_time: today });
  }
  return {
    status: 200,
    message: `${isActivation ? "Activated" : "Recharged"} till ${toDate.split("-").reverse().join("/")}`,
    data: { from_date: fromDate, to_date: toDate, validity_days: daysBetween(today, toDate) },
  };
}
