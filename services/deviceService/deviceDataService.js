import { QueryTypes } from "sequelize";
import { sequelize } from "../../config/db.config.js";
import { portal_device_master, device_upload_master, sim_master } from "../../models/index.js";
import { parseFlexibleDate } from "../../utils/portalHelpers.js";

export const updateActivationData = async (imei) => {
  const dev = await portal_device_master.findOne({ where: { imei: String(imei || "").trim() }, raw: true });
  if (!dev) return { status: 409, message: "No IMEI Found" };

  const upload = await device_upload_master.findOne({ where: { fk_device_id: dev.device_id } });
  if (!upload) return { status: 409, message: "No Device Found" };

  const dt = dev.created_date ? new Date(dev.created_date) : new Date();
  const mm = String(dt.getMonth() + 1).padStart(2, "0");
  const yy = String(dt.getFullYear()).slice(-2);
  const yyyy = dt.getFullYear();
  const last8Uid = String(dev.uid || "").slice(-8);
  const deviceSno = `ACT1ACI${mm}${yy}${last8Uid}`;
  const activationString = `${deviceSno}|${dev.imei}|${dev.iccid}|${mm}/${yyyy}|195`;

  await upload.update({ device_sno: deviceSno, activation_string: activationString, updated_date: new Date() });
  return { status: 200, message: "Activation data updated", data: upload };
};

export const simInformationExternal = async (iccid, mode = "v1") => {
  const sim = await sim_master.findOne({ where: { iccid: String(iccid || "").trim() } });
  if (!sim) return { status: 409, message: "SIM not found" };

  let data;
  if (mode === "v1") {
    const res = await fetch("https://uat.omnicard.co.in/esimV2/client/v1/acute/get-device-details", {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        Client_ID: process.env.TAISYS_CLIENT_ID || "THk28DCEYj4VrriJ3XQOq5m9m",
        Client_Secret: process.env.TAISYS_CLIENT_SECRET || "IY3Aa-Dz9Kl-CqC6W-YNd2O-z93tp",
      },
      body: JSON.stringify({ deviceIccid: [iccid] }),
      signal: AbortSignal.timeout(20000),
    });
    data = await res.json();
  } else {
    const res = await fetch("https://paymelon.in/esim/taisys/ACSMVAL", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        k1: process.env.PAYMELON_K1 || "6hZygzSAnzEyk7d6ATChseoWcoM0gJ8xMpO3egEwobFIcP5RW4qHw8sZztCzv87M",
        k2: iccid,
      }),
      signal: AbortSignal.timeout(20000),
    });
    data = await res.json();
  }

  if (data?.apiResponseCode === "NDFX001") {
    return { status: 400, message: data.apiResponseMsg || "No device details found" };
  }

  const list = data?.imeiEntity || data?.ImeiEntity || data?.resultObj || [];
  const item = list[0];
  if (item) {
    await sim.update({
      first_sim: item.primaryMSISDN ?? sim.first_sim,
      first_tsp: item.primaryTSP ?? item.operator1 ?? sim.first_tsp,
      first_status: item.primaryStatus ?? sim.first_status,
      second_sim: item.fallbackMSISDN ?? sim.second_sim,
      second_tsp: item.fallbackTSP ?? item.operator2 ?? sim.second_tsp,
      second_status: item.fallbackStatus ?? sim.second_status,
      card_state: item.cardState ?? sim.card_state,
      card_status: item.cardStatus ?? sim.card_status,
      activated_date: parseFlexibleDate(item.activateOn) ?? sim.activated_date,
      valid_till_date: parseFlexibleDate(item.expiredOn) ?? sim.valid_till_date,
      last_updated_date: new Date(),
    });
  }
  return { status: 200, message: "SIM information fetched", data };
};

export const getDeviceOrderDataList = async ({ ParentId, ClientId = null, FromDate, ToDate }, actor) => {
  const filters = [
    "ur.created_date >= :fromDate",
    "ur.created_date < DATEADD(DAY, 1, CAST(:toDate AS DATE))",
  ];
  const replacements = { fromDate: FromDate, toDate: ToDate };
  if (!actor.isSuperAdmin) {
    filters.push("ur.company_id = :companyId");
    replacements.companyId = actor.companyId;
  }
  if (ParentId) {
    filters.push("ur.parent_id = :parentId");
    replacements.parentId = ParentId;
  }
  if (ClientId) {
    filters.push("ur.created_by = :clientId");
    replacements.clientId = ClientId;
  }

  return sequelize.query(
    `SELECT ur.*, cp.payment_mode, cp.VoucherNo, cp.varify_status_id,
            dc.device_category_name, dsc.device_subcategory_name,
            ps.patment_status AS payment_status_name,
            rs.request_status_name,
            CONCAT(um.first_name, ' ', ISNULL(um.last_name, '')) AS created_by_name,
            up.org_name AS created_by_org,
            (SELECT COUNT(*) FROM order_line_master v
             WHERE v.fk_request_id = ur.pk_request_id AND v.fk_order_header_id = 2) AS IssueQty
     FROM user_request ur
     LEFT JOIN customer_payment cp ON ur.pk_request_id = cp.customer_request_id
     LEFT JOIN store_device_category dc ON ur.fk_category_id = dc.pk_device_category_id
     LEFT JOIN store_device_subcategory dsc ON ur.fk_subcategory_id = dsc.pk_device_subcategory_id
     LEFT JOIN master_payment_status ps ON ur.fk_payment_status_id = ps.payment_status_id
     LEFT JOIN request_status rs ON ur.request_status = rs.request_status_id
     LEFT JOIN user_master um ON ur.created_by = um.id
     LEFT JOIN user_profile up ON um.id = up.user_id
     WHERE ${filters.join(" AND ")}
     ORDER BY ur.pk_request_id DESC`,
    { replacements, type: QueryTypes.SELECT }
  );
};

export const getDeviceOrderSubDataList = async ({ FkRequestId, ClientId }, actor) => {
  const filters = ["l.fk_request_id = :reqId"];
  const replacements = { reqId: Number(FkRequestId) };
  if (!actor.isSuperAdmin) {
    filters.push("l.company_id = :companyId");
    replacements.companyId = actor.companyId;
  }
  if (ClientId) {
    filters.push("l.to_user_id = :clientId");
    replacements.clientId = ClientId;
  }

  return sequelize.query(
    `SELECT l.*, d.uid, d.imei, d.iccid, u.device_sno, u.activation_string,
            s.first_sim, s.first_tsp, s.card_state, s.card_status, si.integrator_name
     FROM order_line_master l
     LEFT JOIN portal_device_master d ON l.fk_device_id = d.device_id
     LEFT JOIN device_upload_master u ON d.device_id = u.fk_device_id
     LEFT JOIN sim_master s ON d.device_id = s.fk_product_id
     LEFT JOIN sim_integrator_master si ON s.fk_integrator_code = si.integrator_code
     WHERE ${filters.join(" AND ")}`,
    { replacements, type: QueryTypes.SELECT }
  );
};

export const getDeviceRawData = async ({ imei_no }) => {
  if (!imei_no || !String(imei_no).trim()) return { status: 400, message: "imei_no is required" };
  const rows = await sequelize.query(
    `SELECT * FROM device_raw_data
     WHERE imei_no = :imei AND CAST(log_date AS DATE) = CAST(GETDATE() AS DATE)
     ORDER BY log_date DESC`,
    { replacements: { imei: String(imei_no).trim() }, type: QueryTypes.SELECT }
  );
  return { status: 200, message: "Raw device data fetched", data: rows };
};

export const deviceSearch = async ({ search_string }, actor) => {
  const q = String(search_string || "").trim();
  if (!q) return { status: 400, message: "search_string is required" };
  const companyFilter = actor.isSuperAdmin ? "" : "AND d.company_id = :companyId";
  const rows = await sequelize.query(
    `SELECT TOP 1 d.*, u.device_sno, u.activation_string,
            s.first_sim, s.first_tsp, s.first_status, s.second_sim, s.second_tsp,
            s.card_state, s.card_status, s.activated_date, s.valid_till_date,
            si.integrator_name, dsc.device_subcategory_name,
            c.name AS CompanyName, CONCAT(um.first_name, ' ', ISNULL(um.last_name, '')) AS OwnerName,
            up.org_name AS OwnerOrg,
            ar.id AS ar_id, ar.vehicle_no, ar.permit_holder_name, ar.permit_holder_mobile
     FROM portal_device_master d
     LEFT JOIN device_upload_master u ON d.device_id = u.fk_device_id
     LEFT JOIN sim_master s ON d.device_id = s.fk_product_id
     LEFT JOIN sim_integrator_master si ON s.fk_integrator_code = si.integrator_code
     LEFT JOIN store_device_subcategory dsc ON d.fk_device_type_id = dsc.pk_device_subcategory_id
     LEFT JOIN company_master c ON d.company_id = c.id
     LEFT JOIN user_master um ON d.user_id = um.id
     LEFT JOIN user_profile up ON um.id = up.user_id
     LEFT JOIN device_activation_request ar ON d.device_id = ar.fk_device_id
     WHERE d.is_deleted = 0 ${companyFilter}
       AND (d.imei LIKE :q OR d.iccid LIKE :q
         OR ISNULL(s.first_sim, '') LIKE :q OR ISNULL(s.second_sim, '') LIKE :q
         OR ISNULL(ar.permit_holder_mobile, '') LIKE :q)`,
    { replacements: { q: `%${q}%`, companyId: actor.companyId }, type: QueryTypes.SELECT }
  );
  const item = rows[0];
  if (!item) return { status: 404, message: "No matching device found" };

  let arInfo = null;
  if (item.ar_id) {
    const [arRow] = await sequelize.query(
      `SELECT ar.*, cert.backend_certificate, cert.authority_certificate,
              fit.invoice_no, fit.invoice_date, fit.calibration_date, fit.recalibration,
              r.RTOCode, r.RTOName
       FROM device_activation_request ar
       LEFT JOIN ar_certificate cert ON ar.id = cert.fk_ar_id
       LEFT JOIN oem_fitment_certificate_details fit ON ar.id = fit.fk_ar_id
       LEFT JOIN RTO_Master r ON ar.fk_rto_id = r.RTOId
       WHERE ar.id = :arId`,
      { replacements: { arId: item.ar_id }, type: QueryTypes.SELECT }
    );
    if (arRow) {
      arInfo = { ...arRow, planName: "14 Month", registration: "New", sosButton: "1", version: "1.1022" };
    }
  }
  return { status: 200, message: "Search completed", data: { ...item, activationRequestInfo: arInfo } };
};
