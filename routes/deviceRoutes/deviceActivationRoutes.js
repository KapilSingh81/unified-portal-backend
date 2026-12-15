import { Router } from "express";
import { portalAuth } from "../../middleware/portalAuth.js";
import * as ctrl from "../../controller/deviceController/deviceActivationController.js";

const router = Router();
router.use(...portalAuth);

/**
 * @swagger
 * tags:
 *   name: Device Activation
 *   description: Vehicle/device activation requests, fitment MIS details, and certificates
 */

/**
 * @swagger
 * /api/Device/GetRegistrationTypeList:
 *   get:
 *     summary: List vehicle/device registration types
 *     tags: [Device Activation]
 *     security:
 *       - bearerAuth: []
 *     responses:
 *       200:
 *         description: Registration types fetched
 *       401:
 *         description: Unauthorized
 *       500:
 *         description: Internal server error
 */
router.get("/GetRegistrationTypeList", ctrl.GetRegistrationTypeList);

/**
 * @swagger
 * /api/Device/AddActivationInfo:
 *   post:
 *     summary: Create or update a device activation request entry
 *     tags: [Device Activation]
 *     security:
 *       - bearerAuth: []
 *     requestBody:
 *       required: true
 *       content:
 *         application/json:
 *           schema:
 *             type: object
 *             properties:
 *               device_imei:
 *                 type: string
 *                 example: "865432109876543"
 *               fk_device_id:
 *                 type: integer
 *                 example: 101
 *               user_id:
 *                 type: string
 *                 format: uuid
 *               fk_owner_id:
 *                 type: string
 *                 format: uuid
 *               fk_state_id:
 *                 type: integer
 *               fk_rto_id:
 *                 type: integer
 *               fk_state_backend_map:
 *                 type: integer
 *               permit_holder_name:
 *                 type: string
 *               permit_holder_mobile:
 *                 type: string
 *               permit_holder_address:
 *                 type: string
 *               permit_holder_aadhar:
 *                 type: string
 *               fk_registration_type:
 *                 type: integer
 *               vehicle_no:
 *                 type: string
 *                 example: "DL01AB1234"
 *               vehicle_mfg_year:
 *                 type: integer
 *                 example: 2024
 *               vehicle_chassis_no:
 *                 type: string
 *               vehicle_engine_no:
 *                 type: string
 *               vehicle_make:
 *                 type: string
 *               vehicle_model:
 *                 type: string
 *               rc_document_upload:
 *                 type: string
 *                 description: Base64-encoded image/document payload
 *               aadhar_document_upload:
 *                 type: string
 *                 description: Base64-encoded image/document payload
 *               invoice_no:
 *                 type: string
 *               invoice_date:
 *                 type: string
 *                 format: date
 *               calibration_date:
 *                 type: string
 *                 format: date
 *               recalibration:
 *                 type: string
 *                 format: date
 *               panic_count:
 *                 type: integer
 *               Installation_date:
 *                 type: string
 *                 format: date
 *               type_tac_no:
 *                 type: string
 *     responses:
 *       200:
 *         description: Data Updated
 *       201:
 *         description: Data Saved
 *       401:
 *         description: Unauthorized
 *       403:
 *         description: Device does not belong to your company
 *       404:
 *         description: Device not found
 *       500:
 *         description: Internal server error
 */
router.post("/AddActivationInfo", ctrl.AddActivationInfo);

/**
 * @swagger
 * /api/Device/GetActivationInfo:
 *   post:
 *     summary: Validate IMEI availability and fetch device activation info
 *     tags: [Device Activation]
 *     security:
 *       - bearerAuth: []
 *     requestBody:
 *       required: true
 *       content:
 *         application/json:
 *           schema:
 *             type: object
 *             required: [device_imei]
 *             properties:
 *               device_imei:
 *                 type: string
 *                 example: "865432109876543"
 *               user_id:
 *                 type: string
 *                 format: uuid
 *     responses:
 *       200:
 *         description: IMEI is free for data entry
 *       400:
 *         description: Invalid IMEI or IMEI assigned to another user
 *       401:
 *         description: Unauthorized
 *       403:
 *         description: Device does not belong to your company
 *       404:
 *         description: IMEI not found
 *       409:
 *         description: IMEI already used for activation
 *       500:
 *         description: Internal server error
 */
router.post("/GetActivationInfo", ctrl.GetActivationInfo);

/**
 * @swagger
 * /api/Device/ActivationRequestList:
 *   post:
 *     summary: List device activation requests for the current user hierarchy
 *     tags: [Device Activation]
 *     security:
 *       - bearerAuth: []
 *     requestBody:
 *       required: false
 *       content:
 *         application/json:
 *           schema:
 *             type: object
 *             properties:
 *               user_id:
 *                 type: string
 *                 format: uuid
 *               company_id:
 *                 type: string
 *                 format: uuid
 *               SearchTerm:
 *                 type: string
 *               PageNumber:
 *                 type: integer
 *                 example: 1
 *               PageSize:
 *                 type: integer
 *                 example: 25
 *     responses:
 *       200:
 *         description: Activation requests fetched
 *       401:
 *         description: Unauthorized
 *       500:
 *         description: Internal server error
 */
router.post("/ActivationRequestList", ctrl.ActivationRequestList);

/**
 * @swagger
 * /api/Device/UpdateMisDetail:
 *   post:
 *     summary: Update OEM fitment MIS details for an activation request
 *     tags: [Device Activation]
 *     security:
 *       - bearerAuth: []
 *     requestBody:
 *       required: true
 *       content:
 *         application/json:
 *           schema:
 *             type: object
 *             required: [fk_ar_id]
 *             properties:
 *               fk_ar_id:
 *                 type: integer
 *                 example: 15
 *               invoice_no:
 *                 type: string
 *               invoice_date:
 *                 type: string
 *                 format: date
 *               calibration_date:
 *                 type: string
 *                 format: date
 *               recalibration:
 *                 type: string
 *                 format: date
 *               panic_count:
 *                 type: integer
 *               Installation_date:
 *                 type: string
 *                 format: date
 *               type_tac_no:
 *                 type: string
 *     responses:
 *       200:
 *         description: MIS detail updated
 *       401:
 *         description: Unauthorized
 *       404:
 *         description: Fitment detail not found
 *       500:
 *         description: Internal server error
 */
router.post("/UpdateMisDetail", ctrl.UpdateMisDetail);

/**
 * @swagger
 * /api/Device/UploadVehicleCertificate:
 *   post:
 *     summary: Upload or update backend and authority certificates for an activation request
 *     tags: [Device Activation]
 *     security:
 *       - bearerAuth: []
 *     requestBody:
 *       required: true
 *       content:
 *         application/json:
 *           schema:
 *             type: object
 *             required: [fk_ar_id]
 *             properties:
 *               fk_ar_id:
 *                 type: integer
 *                 example: 15
 *               backend_certificate_upload:
 *                 type: string
 *                 description: Base64-encoded backend certificate asset
 *               authority_certificate_upload:
 *                 type: string
 *                 description: Base64-encoded authority certificate asset
 *               certificate_upload:
 *                 type: string
 *                 description: Fallback base64-encoded authority certificate asset
 *     responses:
 *       200:
 *         description: Certificates uploaded
 *       401:
 *         description: Unauthorized
 *       404:
 *         description: Certificate record not found
 *       500:
 *         description: Internal server error
 */
router.post("/UploadVehicleCertificate", ctrl.UploadVehicleCertificate);

/**
 * @swagger
 * /api/Device/UpdateSimDetail:
 *   post:
 *     summary: Update SIM details associated with an ICCID
 *     tags: [Device Activation]
 *     security:
 *       - bearerAuth: []
 *     requestBody:
 *       required: true
 *       content:
 *         application/json:
 *           schema:
 *             type: object
 *             required: [iccid]
 *             properties:
 *               iccid:
 *                 type: string
 *                 example: "89910009012345678901"
 *               first_imsi:
 *                 type: string
 *               first_sim:
 *                 type: string
 *               second_imsi:
 *                 type: string
 *               second_sim:
 *                 type: string
 *               activated_date:
 *                 type: string
 *                 example: "2025-01-15"
 *               valid_till_date:
 *                 type: string
 *                 example: "2026-01-15"
 *     responses:
 *       200:
 *         description: SIM detail updated
 *       401:
 *         description: Unauthorized
 *       404:
 *         description: SIM not found
 *       500:
 *         description: Internal server error
 */
router.post("/UpdateSimDetail", ctrl.UpdateSimDetail);

/**
 * @swagger
 * /api/Device/UpdateArRequestStatus:
 *   post:
 *     summary: Update activation request processing status
 *     tags: [Device Activation]
 *     security:
 *       - bearerAuth: []
 *     requestBody:
 *       required: true
 *       content:
 *         application/json:
 *           schema:
 *             type: object
 *             required: [fk_ar_id, fk_status]
 *             properties:
 *               fk_ar_id:
 *                 type: integer
 *                 example: 15
 *               fk_status:
 *                 type: integer
 *                 example: 1
 *               comment:
 *                 type: string
 *                 example: "Approved"
 *     responses:
 *       200:
 *         description: Activation status updated
 *       401:
 *         description: Unauthorized
 *       404:
 *         description: Activation request status not found
 *       500:
 *         description: Internal server error
 */
router.post("/UpdateArRequestStatus", ctrl.UpdateArRequestStatus);

/**
 * @swagger
 * /api/Device/DeleteArRequest:
 *   post:
 *     summary: Delete a vehicle activation request and related certificate/fitment records
 *     tags: [Device Activation]
 *     security:
 *       - bearerAuth: []
 *     requestBody:
 *       required: true
 *       content:
 *         application/json:
 *           schema:
 *             type: object
 *             required: [ar_request_id]
 *             properties:
 *               ar_request_id:
 *                 type: integer
 *                 example: 15
 *     responses:
 *       200:
 *         description: Activation request deleted
 *       401:
 *         description: Unauthorized
 *       404:
 *         description: Activation request not found
 *       500:
 *         description: Internal server error
 */
router.post("/DeleteArRequest", ctrl.DeleteArRequest);

export default router;
