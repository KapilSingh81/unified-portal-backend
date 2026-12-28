import crypto from "node:crypto";
import Razorpay from "razorpay";
import { Op } from "sequelize";
import { Driver } from "../../models/master/driverMasterModel.js";
import { driver_dl_lookup } from "../../models/master/driverDlLookupModel.js";
import { asOwner } from "../../middleware/portalAuth.js";
import { allowedCustomer, toDateOnly } from "./vehicleMasterService.js";

const REUSE_HOURS = 24;
const MAX_FREE_RETRIES = 3;
const normalize = value => String(value ?? "").trim().toUpperCase().replace(/\s+/g, "");
const getLookupPrice = () => Math.round(Number(process.env.DRIVER_DL_PRICE || 10) * 100) / 100;
const endpoint = () => (process.env.IDSPAY_BASE_URL || "https://javabackend.idspay.in/api/v1/prod").replace(/\/+$/, "")
  + (process.env.DRIVER_DL_ENDPOINT || "/srv2/validation/dl");
const credentials = () => ({
  api_id: process.env.DRIVER_DL_API_ID || process.env.VAHAN_RC_API_ID,
  api_key: process.env.DRIVER_DL_API_KEY || process.env.VAHAN_RC_API_KEY,
  token_id: process.env.DRIVER_DL_TOKEN_ID || process.env.VAHAN_RC_TOKEN_ID,
});

export const getDlConfig = () => ({
  status: 200, message: "Licence lookup config",
  data: { price: getLookupPrice(), currency: "INR", enabled: Boolean(
    Number.isFinite(getLookupPrice()) && getLookupPrice() > 0 && endpoint().startsWith("https://") &&
    Object.values(credentials()).every(Boolean) && process.env.RAZORPAY_KEY_ID && process.env.RAZORPAY_KEY_SECRET
  ) },
});

export function mapDlToDriver(data, number, dob) {
  const details = data?.details_of_driving_licence;
  if (!details?.name || normalize(data.dl_number) !== number || toDateOnly(data.dob) !== dob) return null;
  const address = details.address_list?.[0];
  const parts = details.split_address || address?.split_address || {};
  const classes = (Array.isArray(data.badge_details) ? data.badge_details : [])
    .flatMap(b => b.class_of_vehicle || []).filter(v => typeof v === "string");
  const text = value => Array.isArray(value) ? value.flat().join(", ") : String(value || "");
  const validity = data.dl_validity;
  return {
    driver_name: details.name, license_number: number, date_of_birth: dob,
    license_issue_date: toDateOnly(details.date_of_issue) || "",
    license_expiry_date: toDateOnly(validity?.transport?.to) || toDateOnly(validity?.non_transport?.to) || "",
    license_class: [...new Set(classes)].join(", "),
    address: details.address || address?.complete_address || "",
    city: text(parts.city) || text(parts.district), state: text(parts.state),
    pincode: /^\d{6}$/.test(parts.pincode) ? String(parts.pincode) : "",
    licence_status: text(details.status), is_active: /^active$/i.test(details.status || ""),
  };
}

async function callDlApi(lookup) {
  const res = await fetch(endpoint(), {
    method: "POST", headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ ...credentials(), dlNumber: lookup.dl_number,
      dob: lookup.dob.split("-").reverse().join("-") }),
    redirect: "error", signal: AbortSignal.timeout(30000),
  });
  const body = await res.json().catch(() => null);
  const driver = res.ok && Number(body?.status?.code) === 200 &&
    mapDlToDriver(body.data, lookup.dl_number, lookup.dob);
  if (!driver) throw new Error("Licence verification failed");
  return driver;
}

const expired = () => ({ status: 409, message: "Lookup expired. Start a new lookup." });

async function fulfil(lookup) {
  if (lookup.status === "USED") {
    if (Date.now() - new Date(lookup.used_at).getTime() > REUSE_HOURS * 3600000) return expired();
    return { status: 200, message: "Licence details fetched", data: { driver: JSON.parse(lookup.dl_data) } };
  }
  if (lookup.status !== "PAID" || lookup.api_attempts >= MAX_FREE_RETRIES)
    return { status: 409, message: "Lookup unavailable. Contact support before paying again." };
  const attempts = lookup.api_attempts + 1;
  const [claimed] = await driver_dl_lookup.update({ status: "FETCHING", api_attempts: attempts },
    { where: { id: lookup.id, status: "PAID", api_attempts: lookup.api_attempts } });
  if (!claimed) return { status: 409, message: "Lookup already in progress" };
  try {
    const driver = await callDlApi(lookup);
    await driver_dl_lookup.update({ status: "USED", used_at: new Date(), dl_data: JSON.stringify(driver), api_error: null },
      { where: { id: lookup.id } });
    return { status: 200, message: "Licence details fetched", data: { driver } };
  } catch {
    await driver_dl_lookup.update({ status: "PAID", api_error: "Licence verification failed" }, { where: { id: lookup.id } });
    const retry = attempts < MAX_FREE_RETRIES;
    return { status: 502, message: retry ? "Verification failed. Payment saved. Retry without paying again." :
      "Verification failed. Contact support for a refund.", data: { retry, razorpay_order_id: lookup.razorpay_order_id } };
  }
}

export async function createLookupOrder(input, actor) {
  const customer_id = await allowedCustomer(asOwner(actor), input.user_id);
  const dl_number = normalize(input.dlNumber);
  const dob = toDateOnly(input.dob);
  if (!customer_id || !/^[A-Z0-9][A-Z0-9/-]{4,31}$/.test(dl_number) ||
      !dob || dob >= new Date().toISOString().slice(0, 10))
    return { status: 400, message: "Check customer, licence number and date of birth" };
  const scope = { company_id: actor.companyId, user_id: actor.userId, customer_id, dl_number, dob };
  if (await Driver.count({ where: { company_id: actor.companyId, license_number: dl_number, is_deleted: false } }))
    return { status: 409, message: "This licence is already registered" };
  const previous = await driver_dl_lookup.findOne({
    where: { ...scope, [Op.or]: [
      { status: "USED", used_at: { [Op.gte]: new Date(Date.now() - REUSE_HOURS * 3600000) } },
      { status: ["PAID", "FETCHING"] },
    ] }, order: [["created_at", "DESC"]],
  });
  if (previous) return fulfil(previous);
  if (!getDlConfig().data.enabled) return { status: 503, message: "Licence service is not configured" };
  const razorpay = new Razorpay({ key_id: process.env.RAZORPAY_KEY_ID, key_secret: process.env.RAZORPAY_KEY_SECRET });
  const amount = getLookupPrice();
  const order = await razorpay.orders.create({ amount: Math.round(amount * 100), currency: "INR",
    receipt: "dl" + crypto.randomUUID(), notes: { purpose: "DRIVER_DL_LOOKUP" } });
  await driver_dl_lookup.create({ ...scope, amount, razorpay_order_id: order.id });
  return { status: 200, message: "Order created", data: {
    payment_required: true, key_id: process.env.RAZORPAY_KEY_ID, order_id: order.id,
    amount: Math.round(amount * 100), currency: "INR",
  } };
}

export const verifyAndFetch = async ({ razorpay_order_id, razorpay_payment_id, razorpay_signature }, actor) => {
  if (!razorpay_order_id) return { status: 400, message: "razorpay_order_id is required" };
  const lookup = await driver_dl_lookup.findOne({ where: { razorpay_order_id, user_id: actor.userId, company_id: actor.companyId } });
  if (!lookup || !await allowedCustomer(asOwner(actor), lookup.customer_id)) return { status: 404, message: "Lookup order not found" };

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

      return { status: 400, message: "Payment verification failed" };
    }
    const [paid] = await driver_dl_lookup.update({ status: "PAID", razorpay_payment_id, paid_at: new Date() },
      { where: { id: lookup.id, status: "CREATED" } });
    if (!paid) return { status: 409, message: "Order is already being processed" };
    await lookup.reload();
  } else if (lookup.status === "FAILED") {
    return { status: 400, message: "Payment verification failed for this order" };
  }

  const result = await fulfil(lookup);
  if (result.status === 200) result.data.charged = true;
  return result;
};
