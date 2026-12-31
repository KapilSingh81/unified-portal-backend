import { Op, QueryTypes } from "sequelize";
import { sequelize } from "../../config/db.config.js";
import {
  userModel,
  portal_device_master,
  sim_master,
  device_activation_request,
  device_activation_request_status,
  registration_type_master,
  ar_certificate,
  oem_fitment_certificate_details,
} from "../../models/index.js";
import { resolveAccessibleUserIds } from "../../middleware/portalAuth.js";
import { saveUploadedAsset, parseFlexibleDate } from "../../utils/portalHelpers.js";
import { withCommunicationVehicle } from "../communicationService/communicationService.js";
import { isDigits } from "./deviceMasterService.js";

const UPLOAD_BASE_URL = process.env.UPLOAD_BASE_URL || "/Uploads";

export const getRegistrationTypeList = async () => registration_type_master.findAll({ raw: true });

export const getActivationInfo = async ({ device_imei, user_id }, actor) => {
  const imei = String(device_imei || "").trim();
  if (imei.length !== 15 || !isDigits(imei)) return { status: 400, message: "Invalid IMEI" };

  const dev = await portal_device_master.findOne({ where: { imei, is_deleted: false }, raw: true });
  if (!dev) return { status: 404, message: "IMEI not found" };
  if (!actor.isSuperAdmin && dev.company_id !== actor.companyId) {
    return { status: 403, message: "Device does not belong to your company" };
  }

  const checkUserId = user_id || actor.userId;
  if (!actor.isAdmin && String(dev.user_id).toLowerCase() !== String(checkUserId).toLowerCase()) {
    const owner = await userModel.findByPk(dev.user_id, { attributes: ["first_name", "user_name"], raw: true });
    return { status: 400, message: `This IMEI is assigned to user ${owner?.user_name || dev.user_id}` };
  }

  const used = await device_activation_request.count({ where: { fk_device_id: dev.device_id } });
  if (used > 0) return { status: 409, message: "This IMEI already used" };
  if (!dev.is_active) return { status: 409, message: "This device is inactive" };

  return { status: 200, message: "This IMEI free for data entry", data: dev };
};

export const addActivationInfo = async (dto, actor) => {
  const dev = dto.device_imei
    ? await portal_device_master.findOne({ where: { imei: String(dto.device_imei).trim() }, raw: true })
    : await portal_device_master.findByPk(Number(dto.fk_device_id), { raw: true });

  if (!dev) return { status: 404, message: "Device not found" };
  if (!actor.isSuperAdmin && dev.company_id !== actor.companyId) {
    return { status: 403, message: "Device does not belong to your company" };
  }

  const existing = await device_activation_request.findOne({ where: { fk_device_id: dev.device_id } });
  if (!existing && !dev.is_active) return { status: 409, message: "This device is inactive" };
  const now = new Date();
  const rcDoc = saveUploadedAsset(dto.rc_document_upload, "Profile", "RC", ".jpg");
  const aadharDoc = saveUploadedAsset(dto.aadhar_document_upload, "Profile", "AADHAR", ".jpg");
  // Fitment photos (optional): device, vehicle and installed-fitment images.
  const deviceImage = saveUploadedAsset(dto.device_image_upload, "Fitment", "DEVICE", ".jpg");
  const vehicleImage = saveUploadedAsset(dto.vehicle_image_upload, "Fitment", "VEHICLE", ".jpg");
  const fitmentImage = saveUploadedAsset(dto.fitment_image_upload, "Fitment", "FITMENT", ".jpg");

  if (!existing) {
    const year = now.getFullYear();
    const latest = await oem_fitment_certificate_details.findOne({
      where: { invoice_no: { [Op.like]: `ACT/FTM/${year}/%` } },
      order: [["id", "DESC"]],
      raw: true,
    });
    let seq = 1;
    if (latest?.invoice_no) {
      const parts = latest.invoice_no.split("/");
      const n = parseInt(parts[parts.length - 1], 10);
      if (!Number.isNaN(n)) seq = n + 1;
    }
    const invoiceNo = `ACT/FTM/${year}/${String(seq).padStart(6, "0")}`;

    // Live tracking shows the vehicle number of the communication server
    const save = () => sequelize.transaction(async (transaction) => {
      const ar = await device_activation_request.create(
        {
          company_id: dev.company_id,
          user_id: dto.user_id || dev.user_id || actor.userId,
          fk_device_id: dev.device_id,
          fk_state_id: Number(dto.fk_state_id || 0),
          fk_rto_id: Number(dto.fk_rto_id || 0),
          fk_state_backend_map: Number(dto.fk_state_backend_map || 0),
          permit_holder_name: dto.permit_holder_name || "",
          permit_holder_mobile: dto.permit_holder_mobile || "",
          permit_holder_address: dto.permit_holder_address || "",
          permit_holder_aadhar: dto.permit_holder_aadhar || "",
          fk_registration_type: Number(dto.fk_registration_type || 0),
          vehicle_no: dto.vehicle_no || "",
          vehicle_mfg_year: Number(dto.vehicle_mfg_year || now.getFullYear()),
          vehicle_chassis_no: dto.vehicle_chassis_no || null,
          vehicle_engine_no: dto.vehicle_engine_no || null,
          vehicle_make: dto.vehicle_make || null,
          vehicle_model: dto.vehicle_model || null,
          rc_document: rcDoc,
          aadhar_document: aadharDoc,
          fk_created_by: actor.userId,
          creation_time: now,
          last_update_on: now,
          fk_owner_id: dto.fk_owner_id || dev.user_id,
        },
        { transaction }
      );

      await device_activation_request_status.create(
        { fk_ar_id: ar.id, fk_status: 0, comment: "Pending", creation_time: now, last_update_time: now },
        { transaction }
      );

      await oem_fitment_certificate_details.create(
        {
          fk_ar_id: ar.id,
          invoice_no: invoiceNo,
          invoice_date: dto.invoice_date ? new Date(dto.invoice_date) : now,
          calibration_date: dto.calibration_date ? new Date(dto.calibration_date) : null,
          recalibration: dto.recalibration ? new Date(dto.recalibration) : null,
          panic_count: dto.panic_count ?? null,
          Installation_date: dto.Installation_date ? new Date(dto.Installation_date) : null,
          type_tac_no: dto.type_tac_no ?? null,
          device_image: deviceImage,
          vehicle_image: vehicleImage,
          fitment_image: fitmentImage,
          creation_time: now,
          last_update_time: now,
        },
        { transaction }
      );

      await ar_certificate.create(
        { fk_ar_id: ar.id, backend_certificate: null, authority_certificate: null, creation_time: now, last_update_on: now },
        { transaction }
      );
    });

    await (dto.vehicle_no ? withCommunicationVehicle(dev, dto.vehicle_no, save) : save());
    return { status: 201, message: "Data Saved" };
  }

  const save = () => sequelize.transaction(async (transaction) => {
    await existing.update(
      {
        fk_state_id: dto.fk_state_id ?? existing.fk_state_id,
        fk_rto_id: dto.fk_rto_id ?? existing.fk_rto_id,
        permit_holder_name: dto.permit_holder_name ?? existing.permit_holder_name,
        permit_holder_mobile: dto.permit_holder_mobile ?? existing.permit_holder_mobile,
        permit_holder_address: dto.permit_holder_address ?? existing.permit_holder_address,
        permit_holder_aadhar: dto.permit_holder_aadhar ?? existing.permit_holder_aadhar,
        vehicle_no: dto.vehicle_no ?? existing.vehicle_no,
        vehicle_chassis_no: dto.vehicle_chassis_no ?? existing.vehicle_chassis_no,
        vehicle_engine_no: dto.vehicle_engine_no ?? existing.vehicle_engine_no,
        vehicle_make: dto.vehicle_make ?? existing.vehicle_make,
        vehicle_model: dto.vehicle_model ?? existing.vehicle_model,
        rc_document: rcDoc || existing.rc_document,
        aadhar_document: aadharDoc || existing.aadhar_document,
        last_update_on: now,
      },
      { transaction }
    );

    const fitment = await oem_fitment_certificate_details.findOne({
      where: { fk_ar_id: existing.id },
      transaction,
    });
    if (fitment) {
      await fitment.update(
        {
          invoice_no: dto.invoice_no ?? fitment.invoice_no,
          invoice_date: dto.invoice_date ? new Date(dto.invoice_date) : fitment.invoice_date,
          calibration_date: dto.calibration_date ? new Date(dto.calibration_date) : fitment.calibration_date,
          recalibration: dto.recalibration ? new Date(dto.recalibration) : fitment.recalibration,
          panic_count: dto.panic_count ?? fitment.panic_count,
          Installation_date: dto.Installation_date ? new Date(dto.Installation_date) : fitment.Installation_date,
          type_tac_no: dto.type_tac_no ?? fitment.type_tac_no,
          device_image: deviceImage || fitment.device_image,
          vehicle_image: vehicleImage || fitment.vehicle_image,
          fitment_image: fitmentImage || fitment.fitment_image,
          last_update_time: now,
        },
        { transaction }
      );
    }
  });

  await (dto.vehicle_no ? withCommunicationVehicle(dev, dto.vehicle_no, save) : save());
  return { status: 200, message: "Data Updated" };
};

export const activationRequestList = async (dto = {}, actor, { exportAll = false } = {}) => {
  const allowedIds = await resolveAccessibleUserIds(actor, dto.user_id || null, dto.company_id || null);
  if (!allowedIds) return { TotalRecords: 0, PageNumber: 1, PageSize: 25, Records: [] };

  const page = Math.max(1, Number(dto.PageNumber) || 1);
  const limit = Math.max(1, Math.min(200, Number(dto.PageSize) || 25));
  const offset = (page - 1) * limit;
  const filters = ["d.is_deleted = 0"];
  const replacements = { offset, limit };

  if (!actor.isSuperAdmin) {
    filters.push("ar.company_id = :companyId");
    replacements.companyId = actor.companyId;
  }
  if (!actor.isAdmin || dto.user_id) {
    if (!allowedIds.length) return { TotalRecords: 0, PageNumber: page, PageSize: limit, Records: [] };
    filters.push("(ar.user_id IN (:userIds) OR d.user_id IN (:userIds))");
    replacements.userIds = allowedIds;
  }

  const search = String(dto.SearchTerm || "").trim();
  if (search) {
    filters.push("(d.imei LIKE :q OR d.iccid LIKE :q OR d.uid LIKE :q OR ar.vehicle_no LIKE :q OR ar.permit_holder_name LIKE :q OR CAST(ar.id AS varchar(20)) = :requestId)");
    replacements.q = `%${search}%`;
    replacements.requestId = search;
  }
  const whereSql = filters.join(" AND ");

  const [countRow] = await sequelize.query(
    `SELECT COUNT(*) AS TotalRecords
     FROM device_activation_request ar
     INNER JOIN portal_device_master d ON ar.fk_device_id = d.device_id
     INNER JOIN RTO_Master r ON ar.fk_rto_id = r.RTOId
     INNER JOIN device_activation_request_status st ON ar.id = st.fk_ar_id
     INNER JOIN State_Master sm ON ar.fk_state_id = sm.StateId
     WHERE ${whereSql}`,
    { replacements, type: QueryTypes.SELECT }
  );

  const rows = await sequelize.query(
    `SELECT ar.*, d.uid, d.imei, d.iccid, r.RTOCode, r.RTOName, sm.StateName,
            st.fk_status, st.comment,
            CASE WHEN st.fk_status = 0 THEN 'Pending' ELSE 'Close' END AS ArsStatus,
            CONCAT(FORMAT(ISNULL(d.created_date, GETDATE()), 'yyMMdd'), '-', d.device_id) AS ArValue,
            cert.backend_certificate, cert.authority_certificate,
            fit.invoice_no, fit.invoice_date, fit.calibration_date, fit.recalibration, fit.panic_count, fit.Installation_date, fit.type_tac_no,
            sim.first_sim, sim.first_tsp, sim.card_status, sim.valid_till_date,
            u.device_sno, u.activation_string,
            c.name AS CompanyName, CONCAT(um.first_name, ' ', ISNULL(um.last_name, '')) AS OwnerName,
            b.BackendName,
            CONVERT(varchar(10), val.next_recharge_date, 23) AS validity_till,
            CONVERT(varchar(10), val.customer_recharge_date, 23) AS last_recharge_date,
            DATEDIFF(day, CAST(GETDATE() AS date), val.next_recharge_date) AS validity_days,
            val.current_point_type
     FROM device_activation_request ar
     INNER JOIN portal_device_master d ON ar.fk_device_id = d.device_id
     INNER JOIN RTO_Master r ON ar.fk_rto_id = r.RTOId
     INNER JOIN device_activation_request_status st ON ar.id = st.fk_ar_id
     INNER JOIN State_Master sm ON ar.fk_state_id = sm.StateId
     LEFT JOIN ar_certificate cert ON ar.id = cert.fk_ar_id
     LEFT JOIN oem_fitment_certificate_details fit ON ar.id = fit.fk_ar_id
     LEFT JOIN sim_master sim ON d.device_id = sim.fk_product_id
     LEFT JOIN device_upload_master u ON d.device_id = u.fk_device_id
     LEFT JOIN company_master c ON ar.company_id = c.id
     LEFT JOIN user_master um ON d.user_id = um.id
     LEFT JOIN Backend_Master b ON d.fk_backend_id = b.BackendId
     OUTER APPLY (
       SELECT TOP 1 v.next_recharge_date, v.customer_recharge_date, v.current_point_type
       FROM customer_device_validity v
       WHERE v.fk_device_id = d.device_id
       ORDER BY v.id DESC
     ) val
     WHERE ${whereSql}
     ORDER BY ar.id DESC
     ${exportAll ? "" : "OFFSET :offset ROWS FETCH NEXT :limit ROWS ONLY"}`,
    { replacements, type: QueryTypes.SELECT }
  );

  return {
    TotalRecords: countRow?.TotalRecords || 0,
    PageNumber: page,
    PageSize: limit,
    Records: rows.map((x) => ({
      ...x,
      rc_document_url: x.rc_document ? `${UPLOAD_BASE_URL}/Profile/${x.rc_document}` : "#",
      aadhar_document_url: x.aadhar_document ? `${UPLOAD_BASE_URL}/Profile/${x.aadhar_document}` : "#",
      backend_certificate_url: x.backend_certificate ? `${UPLOAD_BASE_URL}/Profile/${x.backend_certificate}` : "#",
      authority_certificate_url: x.authority_certificate ? `${UPLOAD_BASE_URL}/Profile/${x.authority_certificate}` : "#",
    })),
  };
};

export const updateMisDetail = async (dto) => {
  const row = await oem_fitment_certificate_details.findOne({ where: { fk_ar_id: Number(dto.fk_ar_id) } });
  if (!row) return { status: 404, message: "Fitment detail not found" };
  await row.update({
    invoice_no: dto.invoice_no ?? row.invoice_no,
    invoice_date: dto.invoice_date ? new Date(dto.invoice_date) : row.invoice_date,
    calibration_date: dto.calibration_date ? new Date(dto.calibration_date) : row.calibration_date,
    recalibration: dto.recalibration ? new Date(dto.recalibration) : row.recalibration,
    panic_count: dto.panic_count ?? row.panic_count,
    Installation_date: dto.Installation_date ? new Date(dto.Installation_date) : row.Installation_date,
    type_tac_no: dto.type_tac_no ?? row.type_tac_no,
    last_update_time: new Date(),
  });
  return { status: 200, message: "MIS detail updated", data: row };
};

export const vehicleCertificateUpload = async (dto) => {
  const row = await ar_certificate.findOne({ where: { fk_ar_id: Number(dto.fk_ar_id) } });
  if (!row) return { status: 404, message: "Certificate record not found" };
  const bkd = saveUploadedAsset(dto.backend_certificate_upload, "Profile", "Bkd", ".jpg");
  const authCert = saveUploadedAsset(dto.authority_certificate_upload || dto.certificate_upload, "Profile", "AuthCert", ".jpg");
  await row.update({
    backend_certificate: bkd || row.backend_certificate,
    authority_certificate: authCert || row.authority_certificate,
    last_update_on: new Date(),
  });
  return { status: 200, message: "Certificates uploaded", data: row };
};

export const updateSimDetail = async (dto) => {
  const sim = await sim_master.findOne({ where: { iccid: String(dto.iccid || "").trim() } });
  if (!sim) return { status: 404, message: "SIM not found" };
  await sim.update({
    first_imsi: dto.first_imsi ?? sim.first_imsi,
    first_sim: dto.first_sim ?? sim.first_sim,
    second_imsi: dto.second_imsi ?? sim.second_imsi,
    second_sim: dto.second_sim ?? sim.second_sim,
    activated_date: dto.activated_date ? parseFlexibleDate(dto.activated_date) : sim.activated_date,
    valid_till_date: dto.valid_till_date ? parseFlexibleDate(dto.valid_till_date) : sim.valid_till_date,
    last_updated_date: new Date(),
  });
  return { status: 200, message: "SIM detail updated", data: sim };
};

export const updateArRequestStatus = async (dto) => {
  const row = await device_activation_request_status.findOne({ where: { fk_ar_id: Number(dto.fk_ar_id) } });
  if (!row) return { status: 404, message: "Activation request status not found" };
  await row.update({
    fk_status: Number(dto.fk_status),
    comment: dto.comment ?? row.comment,
    last_update_time: new Date(),
  });
  return { status: 200, message: "Activation status updated", data: row };
};

export const vehicleArRequestDelete = async (arRequestId, actor) => {
  const ar = await device_activation_request.findOne({
    where: { id: Number(arRequestId), ...(actor.isSuperAdmin ? {} : { company_id: actor.companyId }) },
  });
  if (!ar) return { status: 404, message: "Activation request not found" };
  const device = await portal_device_master.findByPk(ar.fk_device_id, { raw: true });
  const remove = () => sequelize.transaction(async (transaction) => {
    await device_activation_request_status.destroy({ where: { fk_ar_id: ar.id }, transaction });
    await oem_fitment_certificate_details.destroy({ where: { fk_ar_id: ar.id }, transaction });
    await ar_certificate.destroy({ where: { fk_ar_id: ar.id }, transaction });
    await ar.destroy({ transaction });
  });
  await (device ? withCommunicationVehicle(device, null, remove) : remove());
  return { status: 200, message: "Activation request deleted" };
};
