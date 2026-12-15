import { sim_master } from "../models/index.js";
import { appendPortalLog, parseFlexibleDate } from "./portalHelpers.js";

const TAISYS_ACTIVATION_URL =
  process.env.TAISYS_ACTIVATION_URL || "https://apiesim.taisys.in/esim/api-req/cust-upld";
const TAISYS_PREPROD_ACTIVATION_URL =
  process.env.TAISYS_PREPROD_URL || "https://preprod.taisys.in/esimV2/api-req/cust-upld";
const TAISYS_STATUS_URL =
  process.env.TAISYS_STATUS_URL || "https://apiesim.taisys.in/esim/api-req/sim-status";
const TAISYS_DETAILS_V2_URL =
  process.env.TAISYS_DETAILS_V2_URL || "https://apiesim.taisys.in/esim/client/v1/customer/get-device-details";
const TAISYS_CLIENT_ID = process.env.TAISYS_CLIENT_ID || "THk28DCEYj4VrriJ3XQOq5m9m";
const TAISYS_CLIENT_SECRET = process.env.TAISYS_CLIENT_SECRET || "IY3Aa-Dz9Kl-CqC6W-YNd2O-z93tp";

const taisysJsonHeaders = () => ({
  "Content-Type": "application/json",
  Client_ID: TAISYS_CLIENT_ID,
  Client_Secret: TAISYS_CLIENT_SECRET,
});

const taisysAuthHeaders = () => ({
  Client_ID: TAISYS_CLIENT_ID,
  Client_Secret: TAISYS_CLIENT_SECRET,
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
  const res = await fetch(TAISYS_STATUS_URL, {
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
  const res = await fetch(TAISYS_DETAILS_V2_URL, {
    method: "POST",
    headers: taisysJsonHeaders(),
    body: JSON.stringify({ DeviceIccid: iccidList }),
    signal: AbortSignal.timeout(25000),
  });
  const text = await res.text();
  if (!res.ok) throw new Error(`Taisys get-device-details failed (${res.status}): ${text}`);
  return JSON.parse(text);
};

export const callTaisysCustUpload = async (fields, usePreprod = false) => {
  appendPortalLog("TaisysApi", "========= REQUEST START =========");
  const url = usePreprod ? TAISYS_PREPROD_ACTIVATION_URL : TAISYS_ACTIVATION_URL;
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

export const updateSimDetailsByIccid = async (deviceIccid) => {
  const result = await getSimDetailsFromTaisys(deviceIccid);
  const code = result.apiResponseCode || result.ApiResponseCode;
  const entities = result.ImeiEntity || result.imeiEntity || [];

  if (code === "LCM_001" && entities.length > 0) {
    const sim = entities[0];
    const simData = await sim_master.findOne({ where: { iccid: deviceIccid } });
    if (simData) {
      await simData.update({
        first_imsi: sim.imei || sim.Imei || simData.first_imsi,
        first_tsp: sim.operator1 || sim.Operator1 || simData.first_tsp,
        first_sim: sim.primaryMSISDN || sim.PrimaryMSISDN || simData.first_sim,
        first_status: sim.primaryStatus || sim.PrimaryStatus || simData.first_status,
        second_tsp: sim.operator2 || sim.Operator2 || simData.second_tsp,
        second_sim: sim.fallbackMSISDN || sim.FallbackMSISDN || simData.second_sim,
        second_status: sim.fallbackStatus || sim.FallbackStatus || simData.second_status,
        card_state: sim.cardState || sim.CardState || simData.card_state,
        card_status: sim.cardStatus || sim.CardStatus || simData.card_status,
        activated_date: parseFlexibleDate(sim.activateOn || sim.ActivateOn) || simData.activated_date,
        valid_till_date: parseFlexibleDate(sim.expiredOn || sim.ExpiredOn) || simData.valid_till_date,
        sim_plan: sim.plan || sim.Plan || simData.sim_plan,
        singleDualStatus: sim.singleDualStatus || sim.SingleDualStatus || simData.singleDualStatus,
        fallBackIccid: sim.fallBackIccid || sim.FallBackIccid || simData.fallBackIccid,
        apiResponseCode: code,
        apiResponseMsg: result.apiResponseMsg || result.ApiResponseMsg || null,
        last_updated_date: new Date(),
      });
    }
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
