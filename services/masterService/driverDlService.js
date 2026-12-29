import { randomUUID } from "node:crypto";
import { Op } from "sequelize";
import { Driver } from "../../models/master/driverMasterModel.js";
import { driver_dl_lookup } from "../../models/master/driverDlLookupModel.js";
import { asOwner } from "../../middleware/portalAuth.js";
import { allowedCustomer, toDateOnly } from "./vehicleMasterService.js";

const REUSE_HOURS = 24;
const normalize = value => String(value ?? "").trim().toUpperCase().replace(/\s+/g, "");
const endpoint = () => (process.env.IDSPAY_BASE_URL || "https://javabackend.idspay.in/api/v1/prod").replace(/\/+$/, "")
  + (process.env.DRIVER_DL_ENDPOINT || "/srv2/validation/dl");
const credentials = () => ({
  api_id: process.env.DRIVER_DL_API_ID || process.env.VAHAN_RC_API_ID,
  api_key: process.env.DRIVER_DL_API_KEY || process.env.VAHAN_RC_API_KEY,
  token_id: process.env.DRIVER_DL_TOKEN_ID || process.env.VAHAN_RC_TOKEN_ID,
});

export const getDlConfig = () => ({
  status: 200, message: "Licence lookup config",
  data: { enabled: endpoint().startsWith("https://") && Object.values(credentials()).every(Boolean) },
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

/** Fetches the details of one driving licence. Reuses a recent lookup; call again to retry a failure. */
export async function fetchLicence(input, actor) {
  const customer_id = await allowedCustomer(asOwner(actor), input.user_id);
  const dl_number = normalize(input.dlNumber);
  const dob = toDateOnly(input.dob);
  if (!customer_id || !/^[A-Z0-9][A-Z0-9/-]{4,31}$/.test(dl_number) ||
      !dob || dob >= new Date().toISOString().slice(0, 10))
    return { status: 400, message: "Check customer, licence number and date of birth" };
  const scope = { company_id: actor.companyId, user_id: actor.userId, customer_id, dl_number, dob };
  if (await Driver.count({ where: { company_id: actor.companyId, license_number: dl_number, is_deleted: false } }))
    return { status: 409, message: "This licence is already registered" };
  const latest = where => driver_dl_lookup.findOne({ where: { ...scope, ...where }, order: [["created_at", "DESC"]] });
  const recent = await latest({ status: "USED", used_at: { [Op.gte]: new Date(Date.now() - REUSE_HOURS * 3600000) } });
  if (recent) return { status: 200, message: "Licence details fetched", data: { driver: JSON.parse(recent.dl_data) } };
  if (!getDlConfig().data.enabled) return { status: 503, message: "Licence service is not configured" };

  const lookup = await latest({ status: ["OPEN", "PAID", "FETCHING"] })
    ?? await driver_dl_lookup.create({ ...scope, amount: 0, status: "OPEN", razorpay_order_id: `FREE-${randomUUID()}` });
  // Only one request at a time calls the licence API for a lookup
  const [claimed] = await driver_dl_lookup.update({ status: "FETCHING", api_attempts: lookup.api_attempts + 1 },
    { where: { id: lookup.id, status: ["OPEN", "PAID"], api_attempts: lookup.api_attempts } });
  if (!claimed) return { status: 409, message: "Lookup already in progress" };
  try {
    const driver = await callDlApi(lookup);
    await driver_dl_lookup.update({ status: "USED", used_at: new Date(), dl_data: JSON.stringify(driver), api_error: null },
      { where: { id: lookup.id } });
    return { status: 200, message: "Licence details fetched", data: { driver } };
  } catch {
    await driver_dl_lookup.update({ status: "OPEN", api_error: "Licence verification failed" }, { where: { id: lookup.id } });
    return { status: 502, message: "Licence verification failed. Please try again, or enter the details manually." };
  }
}
