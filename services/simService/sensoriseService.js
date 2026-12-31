import crypto from "crypto";
import { Op, QueryTypes } from "sequelize";
import { sequelize } from "../../config/db.config.js";
import {
  sim_master,
  senso_access_key_token_master,
  senso_access_key_token_master_log,
  senso_request_parent,
  senso_request_child_ccoEntity,
  senso_request_child_mkycEntity,
  sim_api_log,
} from "../../models/index.js";
import { containsPattern, findPage, mapRows } from "../../utils/listPaging.js";
import { parseFlexibleDate } from "../../utils/portalHelpers.js";

const SENSO_RELATION_ID = process.env.SENSORISE_RELATION_ID || "SENSE1007";
const SENSO_PRE_SHARED_KEY =
  process.env.SENSORISE_SHARED_KEY || "$2a$10$3kzR3Ix79tJvsVrvd66Gz.k6CvgieTLrboF4QOkz/nKudXg7X98wq";
const SENSO_QA_BASE =
  process.env.SENSORISE_QA_BASE || "http://sensetouchqa.sensorise.net/SenseLCM-Services-prodbugs";
const SENSO_PROD_BASE =
  process.env.SENSORISE_PROD_BASE || "https://senselcm.sensorise.net/sense-lcm-services-prod";

export const generateSensoriseAccessKey = () => {
  const now = new Date();
  const yyyymmdd = `${now.getUTCFullYear()}${String(now.getUTCMonth() + 1).padStart(2, "0")}${String(now.getUTCDate()).padStart(2, "0")}`;
  const hmac = crypto.createHmac("sha512", Buffer.from(SENSO_PRE_SHARED_KEY, "utf8"));
  hmac.update(`${yyyymmdd}${SENSO_RELATION_ID}`);
  return hmac.digest("hex").toUpperCase();
};

export const generateSensoriseAccessToken = async (accessKey, actor) => {
  const res = await fetch(`${SENSO_QA_BASE}/generateAPIToken`, {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      relationId: SENSO_RELATION_ID,
      cryptologic: "DEFAULT",
      accessKey,
    },
    body: JSON.stringify({ tokenValidity: 24, tokenTransactions: 100 }),
    signal: AbortSignal.timeout(20000),
  });
  const data = await res.json();
  if (data.apiResponseCode === "LCM_001" && data.apiToken) {
    const now = new Date();
    await senso_access_key_token_master_log.create({
      company_id: actor.companyId,
      fk_user_id: actor.userId,
      relationId: SENSO_RELATION_ID,
      shared_key: SENSO_PRE_SHARED_KEY,
      access_key: accessKey,
      access_token: data.apiToken,
      environment: "QA",
      generation_date: now,
    });
  }
  return data;
};

const callSensoriseSimBulk = async (url, relationId, apiToken, iccids) => {
  const res = await fetch(url, {
    method: "POST",
    headers: { "Content-Type": "application/json", relationId, apiToken },
    body: JSON.stringify({ iccids }),
    signal: AbortSignal.timeout(30000),
  });
  return res.json();
};

export const getSensoSimInfo = async ({ version = "v2", envMode = "QA", relationId, apiToken, iccids }) => {
  let token = apiToken;
  const relId = relationId || SENSO_RELATION_ID;
  let url = `${SENSO_QA_BASE}/checkSIMBulk/${version}/`;

  if (envMode === "SKY" || envMode === "ACUTE") {
    const targetEnv = envMode === "SKY" ? "PRO" : "PROD";
    if (envMode === "ACUTE") url = `${SENSO_PROD_BASE}/checkSIMBulk/v2/`;
    const row = await senso_access_key_token_master.findOne({
      where: { relationId: relId, environment: targetEnv },
      order: [["generation_date", "DESC"]],
      raw: true,
    });
    if (!row) return { status: 401, message: "Sensorise API token not found" };
    token = row.access_token;
  }

  const data = await callSensoriseSimBulk(url, relId, token, iccids);
  return { status: 200, message: "Sensorise SIM info fetched", data };
};

export const modifySensoriseSimsBySkylabs = async (skyKey, actor) => {
  if (skyKey !== (process.env.SKYLABS_SENSORISE_KEY || "SKYLABS_2025")) {
    return { status: 401, message: "Invalid key" };
  }
  const [tokenRow] = await sequelize.query(
    `SELECT TOP 1 * FROM senso_access_key_token_master
     WHERE relationId = :relId AND environment = 'PROD' AND company_id = :companyId
       AND DATEDIFF(DAY, generation_date, GETDATE()) = 0
     ORDER BY pk_sens_code DESC`,
    { replacements: { relId: SENSO_RELATION_ID, companyId: actor.companyId }, type: QueryTypes.SELECT }
  );
  if (!tokenRow) return { status: 401, message: "Today's Sensorise PROD token not found" };

  const sims = await sequelize.query(
    `SELECT TOP 1000 a.*
     FROM sim_master a
     INNER JOIN portal_device_master b ON a.fk_product_id = b.device_id
     WHERE a.fk_integrator_code = 2 AND b.company_id = :companyId AND a.is_updated = 0
     ORDER BY a.iccid`,
    { replacements: { companyId: actor.companyId }, type: QueryTypes.SELECT }
  );
  if (!sims.length) return { status: 200, message: "No pending Sensorise SIMs to sync", data: { updated: 0 } };

  const iccids = sims.map((s) => s.iccid);
  const apiRes = await callSensoriseSimBulk(`${SENSO_PROD_BASE}/checkSIMBulk/v2/`, SENSO_RELATION_ID, tokenRow.access_token, iccids);
  if (apiRes.apiResponseCode !== "LCM_001") {
    return { status: 400, message: apiRes.apiResponseMsg || "Sensorise checkSIMBulk failed", data: apiRes };
  }

  const list = apiRes.simDetails || apiRes.sims || apiRes.result || [];
  const now = new Date();
  let updated = 0;
  for (const item of list) {
    const iccid = item.iccid || item.simNo;
    if (!iccid) continue;
    await sim_master.update(
      {
        first_sim: item.primaryMSISDN ?? null,
        first_tsp: item.primaryTSP ?? null,
        first_status: item.primaryStatus ?? null,
        second_sim: item.fallbackMSISDN ?? null,
        second_tsp: item.fallbackTSP ?? null,
        second_status: item.fallbackStatus ?? null,
        card_state: item.cardState ?? null,
        card_status: item.cardStatus ?? null,
        activated_date: parseFlexibleDate(item.commercialActivationDate),
        valid_till_date: parseFlexibleDate(item.commercialExpiryDate),
        is_updated: true,
        last_updated_date: now,
      },
      { where: { iccid } }
    );
    await sim_api_log.create({
      iccid,
      request_time: now,
      response_time: now,
      is_success: true,
      http_status_code: 200,
      response_json: JSON.stringify(item),
      error_message: "",
    });
    updated++;
  }
  return { status: 200, message: `Updated ${updated} Sensorise SIM(s)`, data: { updated } };
};

export const generateCommercialActivation = async (payload, actor) => {
  const [tokenRow] = await sequelize.query(
    `SELECT TOP 1 * FROM senso_access_key_token_master
     WHERE relationId = :relId AND environment = 'PRO' AND CAST(generation_date AS DATE) = CAST(GETDATE() AS DATE)
     ORDER BY pk_sens_code DESC`,
    { replacements: { relId: SENSO_RELATION_ID }, type: QueryTypes.SELECT }
  );
  if (!tokenRow) return { status: 401, message: "Today's Sensorise PRO token not found" };

  const finalPayload = { ...payload, action: "Commercial Activation" };
  const res = await fetch(`${SENSO_PROD_BASE}/createCCO`, {
    method: "POST",
    headers: { "Content-Type": "application/json", relationId: SENSO_RELATION_ID, apiToken: tokenRow.access_token },
    body: JSON.stringify(finalPayload),
    signal: AbortSignal.timeout(30000),
  });
  const apiRes = await res.json();
  if (!res.ok) return { status: res.status, message: apiRes.apiResponseMsg || "createCCO failed", data: apiRes };

  const now = new Date();
  await sequelize.transaction(async (transaction) => {
    const parent = await senso_request_parent.create(
      {
        company_id: actor.companyId,
        customerId: SENSO_RELATION_ID,
        posted_date: now,
        posted_by: actor.userId,
        apiResponseCode: apiRes.apiResponseCode || null,
        apiResponseMsg: apiRes.apiResponseMsg || null,
        srId: apiRes.srId || null,
        reference: apiRes.reference || null,
        srStatus: "PENDING",
        actionRequested: "Commercial Activation",
      },
      { transaction }
    );
    if (Array.isArray(finalPayload.ccoEntity) && finalPayload.ccoEntity.length) {
      await senso_request_child_ccoEntity.bulkCreate(
        finalPayload.ccoEntity.map((c) => ({ ...c, fk_parent_id: parent.pk_parent_request_id })),
        { transaction }
      );
    }
    if (Array.isArray(finalPayload.mkycEntity) && finalPayload.mkycEntity.length) {
      await senso_request_child_mkycEntity.bulkCreate(
        finalPayload.mkycEntity.map(({ iccid, ...m }) => ({
          ...m,
          mkyc_iccid: m.mkyc_iccid ?? iccid,
          posted_date: now,
          posted_by: actor.userId,
          sim_status: "PENDING",
          fk_parent_id: parent.pk_parent_request_id,
        })),
        { transaction }
      );
    }
  });

  return { status: 200, message: "Commercial activation submitted", data: apiRes };
};

export const updateCommercialActivationStatus = async (srid, actor) => {
  const [tokenRow] = await sequelize.query(
    `SELECT TOP 1 * FROM senso_access_key_token_master
     WHERE relationId = :relId AND environment = 'PRO' AND CAST(generation_date AS DATE) = CAST(GETDATE() AS DATE)
     ORDER BY pk_sens_code DESC`,
    { replacements: { relId: SENSO_RELATION_ID }, type: QueryTypes.SELECT }
  );
  if (!tokenRow) return { status: 401, message: "Today's Sensorise PRO token not found" };

  const res = await fetch(`${SENSO_PROD_BASE}/getCcoStatus/${encodeURIComponent(srid)}`, {
    headers: { relationId: SENSO_RELATION_ID, apiToken: tokenRow.access_token },
    signal: AbortSignal.timeout(20000),
  });
  const apiRes = await res.json();
  const parent = await senso_request_parent.findOne({
    where: { srId: srid, ...(actor.isSuperAdmin ? {} : { company_id: actor.companyId }) },
  });
  if (!parent) return { status: 404, message: "Sensorise request not found" };

  await parent.update({
    apiResponseCode: apiRes.apiResponseCode ?? parent.apiResponseCode,
    apiResponseMsg: apiRes.apiResponseMsg ?? parent.apiResponseMsg,
    srStatus: apiRes.srStatus ?? parent.srStatus,
    closureDate: apiRes.closureDate ? new Date(apiRes.closureDate) : parent.closureDate,
    requestedDate: apiRes.requestedDate ? new Date(apiRes.requestedDate) : parent.requestedDate,
    cardCount: apiRes.cardCount ?? parent.cardCount,
    failReason: apiRes.failReason === "null" ? null : apiRes.failReason ?? parent.failReason,
    actionRequested: apiRes.actionRequested ?? parent.actionRequested,
  });

  if (apiRes.srStatus) {
    await senso_request_child_mkycEntity.update(
      { sim_status: apiRes.srStatus },
      { where: { fk_parent_id: parent.pk_parent_request_id } }
    );
  }
  return { status: 200, message: "Commercial activation status updated", data: apiRes };
};

export const getCommercialActivationList = async (actor, paging = null) => {
  const searchIn = ["srId", "srStatus", "pk_parent_request_id", "customerId", "apiResponseCode", "apiResponseMsg", "failReason"];
  if (paging?.searchText) {
    const cards = await senso_request_child_ccoEntity.findAll({
      where: { iccid: { [Op.like]: containsPattern(paging.searchText) } },
      attributes: ["fk_parent_id"], raw: true,
    });
    searchIn.push({ pk_parent_request_id: { [Op.in]: [...new Set(cards.map((c) => c.fk_parent_id))] } });
  }
  const result = await findPage(senso_request_parent, {
    where: actor.isSuperAdmin ? {} : { company_id: actor.companyId },
    order: [["posted_date", "DESC"], ["pk_parent_request_id", "DESC"]],
    raw: true,
  }, paging, searchIn);
  const parents = paging ? result.data : result;
  if (!parents.length) return result;
  const ids = parents.map((p) => p.pk_parent_request_id);
  const [ccos, mkycs] = await Promise.all([
    senso_request_child_ccoEntity.findAll({ where: { fk_parent_id: { [Op.in]: ids } }, raw: true }),
    senso_request_child_mkycEntity.findAll({ where: { fk_parent_id: { [Op.in]: ids } }, raw: true }),
  ]);
  return mapRows(result, (rows) => rows.map((p) => ({
    ...p,
    ccoEntity: ccos.filter((c) => String(c.fk_parent_id) === String(p.pk_parent_request_id)),
    mkycEntity: mkycs.filter((m) => String(m.fk_parent_id) === String(p.pk_parent_request_id)),
  })));
};
