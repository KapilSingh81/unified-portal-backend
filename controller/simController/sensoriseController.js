import ResponseService from "../../utils/httpService.js";
import { readPaging } from "../../utils/listPaging.js";
import { respond } from "../../utils/portalHelpers.js";
import * as svc from "../../services/simService/sensoriseService.js";

const ICCID_PATTERN = /^[a-zA-Z0-9]{15,25}$/;

/** Sensorise expects requestDate as ddMMyy. */
const sensoRequestDate = (date = new Date()) =>
  `${String(date.getDate()).padStart(2, "0")}${String(date.getMonth() + 1).padStart(2, "0")}${String(date.getFullYear()).slice(-2)}`;

/** Trims, de-duplicates and validates ICCIDs. Returns { iccids, invalid }. */
const normaliseIccids = (input) => {
  const list = (Array.isArray(input) ? input : [input])
    .flatMap((v) => String(v ?? "").split(/[\s,]+/))
    .map((v) => v.trim())
    .filter(Boolean);
  const iccids = [...new Set(list)];
  return { iccids, invalid: iccids.filter((v) => !ICCID_PATTERN.test(v)) };
};

const buildCommercialPayload = (iccids) => {
  const requestDate = sensoRequestDate();
  return {
    action: "Commercial Activation",
    ccoEntity: iccids.map((iccid) => ({
      customerId: "SENSE1007",
      utrNo: "00000",
      invoiceNo: "000000",
      iccid,
      projectName: "AIS140_AS-IN-DL-000004",
      productName: "QoSim UICC PLUG INDL DUAL Bootstrap 4G FGD BS_1 CS_12 (A,B) 300MB_200S",
      requestDate,
      price: "00",
    })),
    // Sensorise API field is `iccid`; the service maps it to mkyc_iccid when saving.
    mkycEntity: iccids.map((iccid) => ({
      iccid,
      imei: "111111111111111",
      deviceSerialNo: "1111111111111111111",
    })),
  };
};

const runCommercialActivation = async (req, res, input, { single }) => {
  const { iccids, invalid } = normaliseIccids(input);
  if (!iccids.length) return ResponseService.error(res, "ICCID is required", null, 400);
  if (single && iccids.length > 1) return ResponseService.error(res, "Enter only one ICCID", null, 400);
  if (invalid.length) {
    return ResponseService.error(res, `ICCID must be 15 to 25 alphanumeric characters: ${invalid.join(", ")}`, invalid, 400);
  }
  return respond(res, await svc.generateCommercialActivation(buildCommercialPayload(iccids), req.actor));
};

/** Generates a Sensorise API access key. */
export const GenerateAccessKey = (_req, res) => {
  try {
    return ResponseService.success(res, "Access key generated", { accessKey: svc.generateSensoriseAccessKey() });
  } catch (err) {
    return ResponseService.error(res, err.message);
  }
};

/** Generates a Sensorise API access token from an access key. */
export const GenerateAccessToken = async (req, res) => {
  try {
    const data = await svc.generateSensoriseAccessToken(req.params.accessKey, req.actor);
    return ResponseService.success(res, "Sensorise token generated", data);
  } catch (err) {
    return ResponseService.error(res, err.message);
  }
};

/** Queries Sensorise SIM info (QA v1). */
export const GetSensoSimInfoV1 = async (req, res) => {
  try {
    const iccids = Array.isArray(req.body) ? req.body : req.body?.iccids || [];
    return respond(
      res,
      await svc.getSensoSimInfo({
        version: "v1",
        envMode: "QA",
        apiToken: req.params.accessKey || req.query.apiToken,
        iccids,
      })
    );
  } catch (err) {
    return ResponseService.error(res, err.message);
  }
};

/** Queries Sensorise SIM info (QA v2). */
export const GetSensoSimInfoV2 = async (req, res) => {
  try {
    const iccids = Array.isArray(req.body) ? req.body : req.body?.iccids || [];
    return respond(
      res,
      await svc.getSensoSimInfo({
        version: "v2",
        envMode: "QA",
        apiToken: req.params.accessKey || req.query.apiToken,
        iccids,
      })
    );
  } catch (err) {
    return ResponseService.error(res, err.message);
  }
};

/** Queries Sensorise SIM info (Skylabs v2). */
export const GetSensoSimInfoV2_Sky = async (req, res) => {
  try {
    const iccids = Array.isArray(req.body) ? req.body : req.body?.iccids || [];
    return respond(
      res,
      await svc.getSensoSimInfo({
        version: "v2",
        envMode: "SKY",
        relationId: req.query.relationId,
        iccids,
      })
    );
  } catch (err) {
    return ResponseService.error(res, err.message);
  }
};

/** Queries Sensorise SIM info (Acute v2). */
export const GetSensoSimInfoV2_Acute = async (req, res) => {
  try {
    const iccids = Array.isArray(req.body) ? req.body : req.body?.iccids || [];
    return respond(
      res,
      await svc.getSensoSimInfo({
        version: "v2",
        envMode: "ACUTE",
        relationId: req.query.relationId,
        iccids,
      })
    );
  } catch (err) {
    return ResponseService.error(res, err.message);
  }
};

/** Syncs Sensorise SIMs configured under Skylabs key. */
export const ModifySimInformationBySkylabs = async (req, res) => {
  try {
    return respond(res, await svc.modifySensoriseSimsBySkylabs(req.params.sky_key, req.actor));
  } catch (err) {
    return ResponseService.error(res, err.message);
  }
};

/** Triggers Sensorise commercial activation for a single ICCID. */
export const GenerateCommercialActivationSingle = async (req, res) => {
  try {
    return await runCommercialActivation(req, res, req.body?.iccid, { single: true });
  } catch (err) {
    return ResponseService.error(res, err.message);
  }
};

/** Triggers Sensorise commercial activation for an ICCID array. */
export const GenerateCommercialActivationBulk = async (req, res) => {
  try {
    return await runCommercialActivation(req, res, req.body?.iccid ?? [], { single: false });
  } catch (err) {
    return ResponseService.error(res, err.message);
  }
};

/** Updates Sensorise commercial activation status by SRID. */
export const UpdateCommercialActivationStatus = async (req, res) => {
  try {
    return respond(res, await svc.updateCommercialActivationStatus(req.params.srid, req.actor));
  } catch (err) {
    return ResponseService.error(res, err.message);
  }
};

/** Lists Sensorise commercial activation records. */
export const GetCommercialActivationList = async (req, res) => {
  try {
    return ResponseService.success(res, "Commercial activations fetched", await svc.getCommercialActivationList(req.actor, readPaging(req.query)));
  } catch (err) {
    return ResponseService.error(res, err.message);
  }
};
