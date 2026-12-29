import { sim_master } from "../models/index.js";
import { appendPortalLog, parseFlexibleDate, requireEnv } from "./portalHelpers.js";

const taisysJsonHeaders = () => ({
  "Content-Type": "application/json",
  Client_ID: requireEnv("TAISYS_CLIENT_ID"),
  Client_Secret: requireEnv("TAISYS_CLIENT_SECRET"),
});

/** SIM details lookup has its own client; activation calls keep TAISYS_CLIENT_ID / TAISYS_CLIENT_SECRET. */
const taisysDetailsHeaders = () => ({
  "Content-Type": "application/json",
  Client_ID: requireEnv("TAISYS_DETAILS_CLIENT_ID"),
  Client_Secret: requireEnv("TAISYS_DETAILS_CLIENT_SECRET"),
});

const taisysAuthHeaders = () => ({
  Client_ID: requireEnv("TAISYS_CLIENT_ID"),
  Client_Secret: requireEnv("TAISYS_CLIENT_SECRET"),
});

const buildTaisysFormData = (fields) => {
  const form = new FormData();
  for (const [key, val] of Object.entries(fields)) {
    const finalVal = val === null || val === undefined ? "" : String(val);
    form.append(key, finalVal);
    appendPortalLog("TaisysApi", `FORM_FIELD | ${key} = ${finalVal}`);
  }
  return form;
};

export const getSimStatusFromTaisys = async (reqId) => {
  const res = await fetch(requireEnv("TAISYS_STATUS_URL"), {
    method: "POST",
    headers: taisysJsonHeaders(),
    body: JSON.stringify({ reqId }),
    signal: AbortSignal.timeout(20000),
  });
  const text = await res.text();
  if (!res.ok) throw new Error(`Taisys sim-status failed (${res.status}): ${text}`);
  return JSON.parse(text);
};

export const getSimDetailsFromTaisys = async (iccid) => {
  return getBulkSimDetailsFromTaisys([iccid]);
};

export const getBulkSimDetailsFromTaisys = async (iccidList) => {
  const res = await fetch(requireEnv("TAISYS_DETAILS_V2_URL"), {
    method: "POST",
    headers: taisysDetailsHeaders(),
    body: JSON.stringify({ deviceIccid: iccidList }),
    signal: AbortSignal.timeout(25000),
  });
  const text = await res.text();
  if (!res.ok) throw new Error(`Taisys get-device-details failed (${res.status}): ${text}`);
  return JSON.parse(text);
};

export const callTaisysCustUpload = async (fields, usePreprod = false) => {
  appendPortalLog("TaisysApi", "========= REQUEST START =========");
  const url = requireEnv(usePreprod ? "TAISYS_PREPROD_URL" : "TAISYS_ACTIVATION_URL");
  const form = buildTaisysFormData(fields);
  const res = await fetch(url, {
    method: "POST",
    headers: taisysAuthHeaders(),
    body: form,
    signal: AbortSignal.timeout(30000),
  });
  const text = await res.text();
  appendPortalLog("TaisysApi", `HTTP_STATUS = ${res.status} | RESPONSE_BODY = ${text}`);
  if (!res.ok) {
    throw new Error(`TAISYS Error (${res.status}): ${text}`);
  }
  return JSON.parse(text);
};

export const generateActivationRequestCommon = async (req) => {
  return callTaisysCustUpload({
    action: req.action || req.Action || "",
    Iccid: req.iccid || req.Iccid || "",
    PO_Number: "",
    deviceImei: "",
    deviceEsn: "",
    deviceMake: "",
    deviceModel: "",
    engineNumber: "",
    registrationNumber: "",
    "Single/Dual_status": "D",
    PlanName: req.planName || req.PlanName || "",
    Validity: req.validity || req.Validity || "",
    Project: "",
    RTO_State: "",
    Device_type: "VTS",
    custodianName: "",
    custodianMobNumber: "",
    poiType: "",
    poiNumber: "",
    poaType: "",
    poaNumber: "",
    AddressProofPath: "",
    IDProofS3Path: "",
    pan_S3_path: "",
    Address: "",
    City: "",
    Pincode: "",
    IP1: req.IP1 || "",
    IP2: req.IP2 || "",
    IP3: req.IP3 || "",
    IP4: req.IP4 || "",
    Mob_1: req.Mob_1 || "",
    Mob_2: req.Mob_2 || "",
    Mob_3: "",
    Mob_4: "",
    Profile: req.profile || req.Profile || "",
  });
};

export const generateActivationRequestOP = async (req) => {
  const validityFormatted = req.Validity ? String(Number(req.Validity)) : "";
  return callTaisysCustUpload({
    action: "OP",
    Iccid: req.Iccid || "",
    PO_Number: "",
    deviceImei: req.DeviceImei || "",
    deviceEsn: req.DeviceEsn || "",
    deviceMake: req.DeviceMake || "",
    deviceModel: req.DeviceModel || "",
    engineNumber: "",
    registrationNumber: "",
    "Single/Dual_status": "D",
    PlanName: req.PlanName || "",
    Validity: validityFormatted,
    Project: "AIS140",
    RTO_State: "UP",
    Device_type: "VTS",
    custodianName: req.CustodianName || "",
    custodianMobNumber: req.CustodianMobNumber || "",
    poiType: "",
    poiNumber: "",
    poaType: "",
    poaNumber: "",
    AddressProofPath: "",
    IDProofS3Path: "",
    pan_S3_path: "",
    Address: req.Address || "",
    City: req.City || "",
    Pincode: req.Pincode || "",
    IP1: req.IP1 || "",
    IP2: req.IP2 || "",
    IP3: req.IP3 || "",
    IP4: req.IP4 || "",
    Mob_1: req.Mob_1 || "",
    Mob_2: req.Mob_2 || "",
    Mob_3: "",
    Mob_4: "",
    Profile: req.Profile || "",
  });
};

export const generateActivationRequestBS = async (iccid) =>
  callTaisysCustUpload({
    action: "BS",
    Iccid: iccid,
    "Single/Dual_status": "D",
    PlanName: "250MB_100SMS",
    Validity: "1",
    Device_type: "VTS",
    IP1: "192.168.1.164",
    Mob_1: "8953275221",
    Profile: "A",
  });

export const generateActivationRequestBSTP = async (iccid) =>
  callTaisysCustUpload(
    {
      action: "BSTP",
      Iccid: iccid,
      "Single/Dual_status": "D",
      PlanName: "250MB_100SMS",
      Validity: "1",
      Device_type: "VTS",
      Profile: "A",
    },
    true
  );

export const generateActivationRequestSimplePreprod = async (action, iccid, monthId) =>
  callTaisysCustUpload(
    {
      action,
      Iccid: iccid,
      PlanName: "250MB_100SMS",
      Validity: monthId,
      Project: "OTHERS",
      Profile: "A+B",
    },
    true
  );

/** sim_master fields from a successful (LCM_001) Taisys reply, without blank values; null for any other reply. */
const toSimDetails = (result) => {
  const code = result?.apiResponseCode || result?.ApiResponseCode;
  const sim = (result?.ImeiEntity || result?.imeiEntity || [])[0];
  if (code !== "LCM_001" || !sim) return null;
  const details = {
    first_imsi: sim.imei || sim.Imei,
    first_tsp: sim.operator1 || sim.Operator1,
    first_sim: sim.primaryMSISDN || sim.PrimaryMSISDN,
    first_status: sim.primaryStatus || sim.PrimaryStatus,
    second_tsp: sim.operator2 || sim.Operator2,
    second_sim: sim.fallbackMSISDN || sim.FallbackMSISDN,
    second_status: sim.fallbackStatus || sim.FallbackStatus,
    card_state: sim.cardState || sim.CardState,
    card_status: sim.cardStatus || sim.CardStatus,
    activated_date: parseFlexibleDate(sim.activateOn || sim.ActivateOn),
    valid_till_date: parseFlexibleDate(sim.expiredOn || sim.ExpiredOn),
    sim_plan: sim.plan || sim.Plan,
    singleDualStatus: sim.singleDualStatus || sim.SingleDualStatus,
    fallBackIccid: sim.fallBackIccid || sim.FallBackIccid,
  };
  return {
    ...Object.fromEntries(Object.entries(details).filter(([, value]) => value)),
    apiResponseCode: code,
    apiResponseMsg: result.apiResponseMsg || result.ApiResponseMsg || null,
    last_updated_date: new Date(),
  };
};

/** Looks up a SIM before its device is saved: { details } only for LCM_001, otherwise { error }. */
export const verifySimWithTaisys = async (iccid) => {
  try {
    const result = await getSimDetailsFromTaisys(iccid);
    const details = toSimDetails(result);
    if (details) return { details };
    const code = result?.apiResponseCode || result?.ApiResponseCode || result?.status || "no code";
    appendPortalLog("TaisysSync", `REJECTED | ${iccid} | ${code} | ${result?.apiResponseMsg || result?.ApiResponseMsg || result?.message || ""}`);
    return {
      error: code === "NDFX001" ? "ICCID does not belong to your Taisys account" : `SIM not verified by Taisys (${code})`,
    };
  } catch (err) {
    appendPortalLog("TaisysSync", `UNREACHABLE | ${iccid} | ${err.message}`);
    return { error: "Taisys is not reachable, please try again", unreachable: true };
  }
};

export const updateSimDetailsByIccid = async (deviceIccid) => {
  const result = await getSimDetailsFromTaisys(deviceIccid);
  const details = toSimDetails(result);
  if (details) {
    const simData = await sim_master.findOne({ where: { iccid: deviceIccid } });
    if (simData) await simData.update(details);
  }
  return result;
};

export const validateTaisysActivationRequest = async (iccid, actionName) => {
  if (!iccid || !String(iccid).trim()) {
    return { ok: false, status: 400, message: "ICCID is required." };
  }
  const simData = await sim_master.findOne({ where: { iccid } });
  if (!simData) {
    return { ok: false, status: 404, message: "SIM not found." };
  }

  const apiResult = await getSimDetailsFromTaisys(iccid);
  const entities = apiResult.ImeiEntity || apiResult.imeiEntity || [];
  const sim = entities[0];
  if (!sim) {
    return { ok: false, status: 400, message: "No SIM details found" };
  }
  const code = apiResult.apiResponseCode || apiResult.ApiResponseCode;
  if (code !== "LCM_001") {
    return { ok: false, status: 400, message: apiResult.apiResponseMsg || "Taisys error" };
  }

  const cardStatus = String(sim.cardStatus || sim.CardStatus || "").toUpperCase();
  if (cardStatus === "ACTIVE" && !simData.valid_till_date) {
    return { ok: false, status: 400, message: "Sim Status Active but valid till date is null." };
  }

  let dayDiff = 0;
  if (simData.valid_till_date) {
    dayDiff = Math.floor((new Date(simData.valid_till_date).getTime() - Date.now()) / 86400000) + 1;
  }

  let expectedAction = "";
  if (cardStatus === "INACTIVE") expectedAction = "OP";
  else if (cardStatus === "TERMINATED") expectedAction = "RAC";
  else if (cardStatus === "SUSPENDED") expectedAction = "RN";
  else if (cardStatus === "ACTIVE" && simData.valid_till_date) {
    if (Math.abs(dayDiff) <= 30) expectedAction = "RN";
    else if (dayDiff > 30) expectedAction = "OPTP";
  }

  if (expectedAction !== actionName) {
    return {
      ok: false,
      status: 400,
      message: `Action '${actionName}' is not valid for the current SIM status. Expected action: '${expectedAction}'.`,
    };
  }

  return { ok: true, status: 200, message: "request matched." };
};
