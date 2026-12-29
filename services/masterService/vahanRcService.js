import { randomUUID } from "node:crypto";
import { Op } from "sequelize";
import { master_vehicle, vahan_rc_lookup } from "../../models/index.js";
import { appendPortalLog } from "../../utils/portalHelpers.js";
import { toDateOnly } from "./vehicleMasterService.js";

const REUSE_HOURS = 24; // a vehicle fetched within this window is returned again without calling the RC API

const REG_NO = /^([A-Z]{2}\d{1,2}[A-Z]{0,3}\d{4}|\d{2}BH\d{4}[A-Z]{1,2})$/;
const FUEL_TYPES = ["PETROL", "DIESEL", "CNG", "LPG", "ELECTRIC", "PETROL/CNG", "PETROL/LPG", "HYBRID"];

const normalizeRegNo = (v) => String(v ?? "").replace(/[\s-]/g, "").toUpperCase();

/** Maps the RC API's fuel text ("PETROL(E20)", "PETROL/CNG", "ELECTRIC(BOV)") onto our fixed list. */
const mapFuel = (raw) => {
  const t = String(raw ?? "").toUpperCase().replace(/\s+/g, "");
  if (!t) return "";
  if (FUEL_TYPES.includes(t)) return t;
  if (t.includes("ELECTRIC") || t.includes("BOV")) return "ELECTRIC";
  if (t.includes("HYBRID")) return "HYBRID";
  if (t.includes("PETROL") && t.includes("CNG")) return "PETROL/CNG";
  if (t.includes("PETROL") && t.includes("LPG")) return "PETROL/LPG";
  return ["DIESEL", "PETROL", "CNG", "LPG"].find((f) => t.includes(f)) ?? "";
};

/** RC API `data` -> vehicle master form fields. */
export const mapRcToVehicle = (d = {}) => {
  const mobile = String(d.mobileNumber ?? "").replace(/\D/g, "").slice(-10);
  return {
    reg_no: normalizeRegNo(d.regNo || d.vehicleNumber),
    vehicle_class: d.vehicleClass ?? "",
    chassis_no: normalizeRegNo(d.chassis),
    engine_no: normalizeRegNo(d.engine),
    manufacturer_name: d.vehicleManufacturerName ?? "",
    model: d.model ?? "",
    fuel_type: mapFuel(d.type),
    vehicle_colour: d.vehicleColour ?? "",
    reg_date: toDateOnly(d.regDate) ?? "",
    is_commercial: d.isCommercial === true,

    owner_name: d.owner ?? "",
    owner_father_name: d.ownerFatherName ?? "",
    owner_mobile: /^[6-9]\d{9}$/.test(mobile) ? mobile : "",
    owner_address: d.presentAddress || d.permanentAddress || "",

    rc_expiry_date: toDateOnly(d.rcExpiryDate) ?? "",
    tax_upto: toDateOnly(d.vehicleTaxUpto) ?? "",
    insurance_company: d.vehicleInsuranceCompanyName ?? d.vehicleInsueranceCompanyName ?? "",
    insurance_policy_no: d.vehicleInsurancePolicyNumber ?? "",
    insurance_upto: toDateOnly(d.vehicleInsuranceUpto) ?? "",
    pucc_upto: toDateOnly(d.puccUpto) ?? "",
    fitness_upto: toDateOnly(d.fitUpto ?? d.fitnessUpto) ?? "",
    permit_upto: toDateOnly(d.permitValidUpto ?? d.nationalPermitUpto) ?? "",
  };
};

/** Calls the RC API (server-side only; credentials never reach the browser). */
const callRcApi = async (vehicleNum) => {
  const url = process.env.VAHAN_RC_API_URL;
  if (!url || !process.env.VAHAN_RC_API_KEY) throw new Error("Vahan RC API is not configured");

  const res = await fetch(url, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({
      api_id: process.env.VAHAN_RC_API_ID,
      api_key: process.env.VAHAN_RC_API_KEY,
      token_id: process.env.VAHAN_RC_TOKEN_ID,
      vehicle_num: vehicleNum,
    }),
    signal: AbortSignal.timeout(30000),
  });
  const body = await res.json().catch(() => null);
  const ok = res.ok && Number(body?.status?.code) === 200 && body?.data && typeof body.data === "object";
  appendPortalLog("vahan_rc", `${vehicleNum} | http ${res.status} | ${ok ? "OK" : body?.message || body?.status?.message || "FAILED"}`);
  if (!ok) throw new Error(body?.message || body?.status?.message || `RC API failed (HTTP ${res.status})`);
  return body.data;
};

export const getVahanConfig = () => ({
  status: 200,
  message: "Vahan config",
  data: { enabled: Boolean(process.env.VAHAN_RC_API_URL && process.env.VAHAN_RC_API_KEY) },
});

/** Fetches the RC details of one vehicle. Rejects duplicates and reuses a recent lookup; call again to retry a failure. */
export const fetchRc = async ({ vehicle_num }, actor) => {
  const vehicleNum = normalizeRegNo(vehicle_num);
  if (!REG_NO.test(vehicleNum)) return { status: 400, message: "Enter a valid registration number (e.g. UP33BC0660)" };

  const exists = await master_vehicle.count({ where: { company_id: actor.companyId, reg_no: vehicleNum, is_deleted: false } });
  if (exists) return { status: 409, message: "This vehicle is already in your Vehicle Master" };

  const scope = { company_id: actor.companyId, vehicle_num: vehicleNum };
  const recent = await vahan_rc_lookup.findOne({
    where: { ...scope, status: "USED", used_at: { [Op.gte]: new Date(Date.now() - REUSE_HOURS * 3600 * 1000) } },
    order: [["used_at", "DESC"]],
  });
  if (recent?.rc_data) return { status: 200, message: "RC details fetched", data: { vehicle: mapRcToVehicle(JSON.parse(recent.rc_data)) } };

  if (!getVahanConfig().data.enabled) return { status: 503, message: "Vahan RC API is not configured" };

  const lookup =
    (await vahan_rc_lookup.findOne({ where: { ...scope, status: ["OPEN", "PAID"] }, order: [["created_at", "DESC"]] })) ??
    (await vahan_rc_lookup.create({ ...scope, user_id: actor.userId, amount: 0, status: "OPEN", razorpay_order_id: `FREE-${randomUUID()}` }));
  const api_attempts = lookup.api_attempts + 1;
  try {
    const rc = await callRcApi(vehicleNum);
    await lookup.update({ status: "USED", rc_data: JSON.stringify(rc), used_at: new Date(), api_attempts, api_error: null });
    return { status: 200, message: "RC details fetched", data: { vehicle: mapRcToVehicle(rc) } };
  } catch (err) {
    await lookup.update({ api_attempts, api_error: String(err.message).slice(0, 500) });
    return { status: 502, message: `${err.message}. Please try again, or enter the details manually.` };
  }
};
