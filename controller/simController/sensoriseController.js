import ResponseService from "../../utils/httpService.js";
import { respond } from "../../utils/portalHelpers.js";
import * as svc from "../../services/simService/sensoriseService.js";

const buildCommercialPayload = (iccids) => ({
  action: "Commercial Activation",
  ccoEntity: iccids.map((iccid) => ({
    customerId: "SENSE1007",
    utrNo: "00000",
    invoiceNo: "000000",
    iccid,
    projectName: "AIS140_AS-IN-DL-000004",
    productName: "QoSim UICC PLUG INDL DUAL Bootstrap 4G FGD BS_1 CS_12 (A,B) 300MB_200S",
    price: "00",
  })),
  mkycEntity: iccids.map((iccid) => ({
    mkyc_iccid: iccid,
    imei: "111111111111111",
    deviceSerialNo: "1111111111111111111",
  })),
});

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

/** Triggers Sensorise commercial activation from raw payload. */
export const GenerateCommercialActivation = async (req, res) => {
  try {
    return respond(res, await svc.generateCommercialActivation(req.body, req.actor));
  } catch (err) {
    return ResponseService.error(res, err.message);
  }
};

/** Triggers Sensorise commercial activation for a single ICCID. */
export const GenerateCommercialActivationSingle = async (req, res) => {
  try {
    const payload = buildCommercialPayload([req.body.iccid]);
    return respond(res, await svc.generateCommercialActivation(payload, req.actor));
  } catch (err) {
    return ResponseService.error(res, err.message);
  }
};

/** Triggers Sensorise commercial activation for an ICCID array. */
export const GenerateCommercialActivationBulk = async (req, res) => {
  try {
    const iccids = req.body.iccid || [];
    const payload = buildCommercialPayload(iccids);
    return respond(res, await svc.generateCommercialActivation(payload, req.actor));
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
    return ResponseService.success(res, "Commercial activations fetched", await svc.getCommercialActivationList(req.actor));
  } catch (err) {
    return ResponseService.error(res, err.message);
  }
};
