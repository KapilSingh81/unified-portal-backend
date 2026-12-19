import crypto from "crypto";
import Razorpay from "razorpay";
import { Op } from "sequelize";
import { master_vehicle, vahan_rc_lookup } from "../../models/index.js";
import { appendPortalLog } from "../../utils/portalHelpers.js";
import { toDateOnly } from "./vehicleMasterService.js";

const razorpay = new Razorpay({
  key_id: process.env.RAZORPAY_KEY_ID,
  key_secret: process.env.RAZORPAY_KEY_SECRET,
});

const REUSE_HOURS = 24; // a vehicle fetched within this window is returned again without charging
const MAX_FREE_RETRIES = 3; // RC API retries allowed on one paid lookup

const REG_NO = /^([A-Z]{2}\d{1,2}[A-Z]{0,3}\d{4}|\d{2}BH\d{4}[A-Z]{1,2})$/;
const FUEL_TYPES = ["PETROL", "DIESEL", "CNG", "LPG", "ELECTRIC", "PETROL/CNG", "PETROL/LPG", "HYBRID"];

export const getLookupPrice = () => {
  const price = Number(process.env.VAHAN_RC_PRICE);
  return Number.isFinite(price) && price > 0 ? Math.round(price * 100) / 100 : 10;
};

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

/** Calls the paid RC API (server-side only; credentials never reach the browser). */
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

/** Fetches RC data for a PAID lookup and marks it USED. Safe to call again after a failure. */
const fulfil = async (lookup) => {
  if (lookup.status === "USED" && lookup.rc_data) {
    return { status: 200, message: "RC details fetched", data: { lookup_id: lookup.id, vehicle: mapRcToVehicle(JSON.parse(lookup.rc_data)) } };
  }
  if (lookup.api_attempts >= MAX_FREE_RETRIES) {
    return { status: 502, message: "RC service is unavailable for this vehicle. Please contact support for a refund.", data: { lookup_id: lookup.id, retry: false } };
  }
  try {
    const rc = await callRcApi(lookup.vehicle_num);
    await lookup.update({ status: "USED", rc_data: JSON.stringify(rc), used_at: new Date(), api_attempts: lookup.api_attempts + 1, api_error: null });
    return { status: 200, message: "RC details fetched", data: { lookup_id: lookup.id, vehicle: mapRcToVehicle(rc) } };
  } catch (err) {
    await lookup.update({ api_attempts: lookup.api_attempts + 1, api_error: String(err.message).slice(0, 500) });
    const retry = lookup.api_attempts < MAX_FREE_RETRIES;
    return {
      status: 502,
      message: `${err.message}. ${retry ? "Payment is saved — you can retry without paying again." : "Please contact support for a refund."}`,
      data: { lookup_id: lookup.id, razorpay_order_id: lookup.razorpay_order_id, retry },
    };
  }
};

export const getVahanConfig = () => ({
  status: 200,
  message: "Vahan config",
  data: { price: getLookupPrice(), currency: "INR", enabled: Boolean(process.env.VAHAN_RC_API_URL && process.env.VAHAN_RC_API_KEY) },
});

/**
 * Step 1: before charging, reject duplicates and reuse a recent/pending paid lookup.
 * Otherwise create a Razorpay order for one lookup.
 */
export const createLookupOrder = async ({ vehicle_num }, actor) => {
  const vehicleNum = normalizeRegNo(vehicle_num);
  if (!REG_NO.test(vehicleNum)) return { status: 400, message: "Enter a valid registration number (e.g. UP33BC0660)" };

  const exists = await master_vehicle.count({ where: { company_id: actor.companyId, reg_no: vehicleNum, is_deleted: false } });
  if (exists) return { status: 409, message: "This vehicle is already in your Vehicle Master" };

  const since = new Date(Date.now() - REUSE_HOURS * 3600 * 1000);
  const previous = await vahan_rc_lookup.findOne({
    where: {
      company_id: actor.companyId,
      vehicle_num: vehicleNum,
      [Op.or]: [
        { status: "USED", used_at: { [Op.gte]: since } },
        { status: "PAID", api_attempts: { [Op.lt]: MAX_FREE_RETRIES } },
      ],
    },
    order: [["created_at", "DESC"]],
  });
  if (previous) {
    const result = await fulfil(previous);
    if (result.status === 200) {
      result.message = "Already fetched recently — no charge";
      result.data.charged = false;
    }
    return result;
  }

  if (!getVahanConfig().data.enabled) return { status: 503, message: "Vahan RC API is not configured" };

  const amount = getLookupPrice();
  const order = await razorpay.orders.create({
    amount: Math.round(amount * 100),
    currency: "INR",
    receipt: `rc${Date.now()}`.slice(0, 40),
    notes: { purpose: "VAHAN_RC_LOOKUP", user_id: actor.userId, vehicle_num: vehicleNum },
  });
  await vahan_rc_lookup.create({
    company_id: actor.companyId,
    user_id: actor.userId,
    vehicle_num: vehicleNum,
    amount,
    currency: "INR",
    razorpay_order_id: order.id,
  });
  return {
    status: 200,
    message: "Order created",
    data: {
      payment_required: true,
      key_id: process.env.RAZORPAY_KEY_ID,
      order_id: order.id,
      amount: Math.round(amount * 100),
      currency: "INR",
      vehicle_num: vehicleNum,
    },
  };
};

/**
 * Step 2: verify the Razorpay signature, then fetch RC data.
 * Calling again with the same order after an RC failure retries the fetch without a new charge.
 */
export const verifyAndFetch = async ({ razorpay_order_id, razorpay_payment_id, razorpay_signature }, actor) => {
  if (!razorpay_order_id) return { status: 400, message: "razorpay_order_id is required" };
  const lookup = await vahan_rc_lookup.findOne({ where: { razorpay_order_id, user_id: actor.userId } });
  if (!lookup) return { status: 404, message: "Lookup order not found" };

  if (lookup.status === "CREATED") {
    if (!razorpay_payment_id || !razorpay_signature) {
      return { status: 400, message: "razorpay_payment_id and razorpay_signature are required" };
    }
    const expected = crypto
      .createHmac("sha256", process.env.RAZORPAY_KEY_SECRET)
      .update(`${razorpay_order_id}|${razorpay_payment_id}`)
      .digest("hex");
    const a = Buffer.from(expected);
    const b = Buffer.from(String(razorpay_signature));
    if (a.length !== b.length || !crypto.timingSafeEqual(a, b)) {
      await lookup.update({ status: "FAILED", razorpay_payment_id });
      return { status: 400, message: "Payment verification failed" };
    }
    await lookup.update({ status: "PAID", razorpay_payment_id, paid_at: new Date() });
  } else if (lookup.status === "FAILED") {
    return { status: 400, message: "Payment verification failed for this order" };
  }

  const result = await fulfil(lookup);
  if (result.status === 200) result.data.charged = true;
  return result;
};
