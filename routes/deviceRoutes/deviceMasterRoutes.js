import { Router } from "express";
import { requireMenuPermission } from "../../middleware/requireMenuPermission.js";
import { checkMenuAccess, portalAuth, requireStaffPermission } from "../../middleware/portalAuth.js";
import { excelUpload } from "../../utils/portalHelpers.js";
import * as ctrl from "../../controller/deviceController/deviceMasterController.js";

const router = Router();
router.use(...portalAuth);

/**
 * @swagger
 * tags:
 *   name: Device Master
 *   description: Portal device inventory, upload, SIM status, and unlink APIs
 */

/**
 * @swagger
 * /api/Device/GetDeviceList:
 *   post:
 *     summary: List portal devices with pagination and filters
 *     tags: [Device Master]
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
 *               devicetypeId:
 *                 type: integer
 *                 example: 1
 *               SearchTerm:
 *                 type: string
 *                 example: "865"
 *               PageNumber:
 *                 type: integer
 *                 example: 1
 *               PageSize:
 *                 type: integer
 *                 example: 25
 *     responses:
 *       200:
 *         description: Devices fetched successfully
 *       401:
 *         description: Unauthorized
 *       500:
 *         description: Internal server error
 */
router.post("/GetDeviceList", requireStaffPermission(["/portal/inventory/upload"]), ctrl.GetDeviceList);

/**
 * @swagger
 * /api/Device/ExportDeviceList:
 *   post:
 *     summary: Export filtered portal device list as an Excel workbook
 *     tags: [Device Master]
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
 *               devicetypeId:
 *                 type: integer
 *               SearchTerm:
 *                 type: string
 *               IncludeVahanSerial:
 *                 type: boolean
 *                 example: false
 *     responses:
 *       200:
 *         description: Excel file (device-list.xlsx)
 *       401:
 *         description: Unauthorized
 *       403:
 *         description: Forbidden - Missing menu access
 *       500:
 *         description: Internal server error
 */
router.post("/ExportDeviceList", requireStaffPermission(["/portal/inventory/upload"]), checkMenuAccess(["Upload Device", "Devices"]), ctrl.ExportDeviceList);

/**
 * @swagger
 * /api/Device/VerifyUploadDeviceData:
 *   post:
 *     summary: Validate a device inventory Excel upload before import
 *     description: Validates UID, IMEI, and ICCID rows from the uploaded Excel file. Option IDs can be sent in form-data or query parameters.
 *     tags: [Device Master]
 *     security:
 *       - bearerAuth: []
 *     requestBody:
 *       required: true
 *       content:
 *         multipart/form-data:
 *           schema:
 *             type: object
 *             required: [file, fk_make_id, fk_model_id, fk_sim_type_id, backend_id]
 *             properties:
 *               file:
 *                 type: string
 *                 format: binary
 *               fk_make_id:
 *                 type: integer
 *                 example: 1
 *               fk_model_id:
 *                 type: integer
 *                 example: 1
 *               fk_sim_type_id:
 *                 type: integer
 *                 example: 1
 *               backend_id:
 *                 type: integer
 *                 example: 1
 *               company_id:
 *                 type: string
 *                 format: uuid
 *               user_id:
 *                 type: string
 *                 format: uuid
 *     responses:
 *       200:
 *         description: Validation completed
 *       400:
 *         description: Missing file, invalid upload options, or empty rows
 *       401:
 *         description: Unauthorized
 *       403:
 *         description: Forbidden - Missing menu access
 *       500:
 *         description: Internal server error
 */
router.post("/VerifyUploadDeviceData", requireStaffPermission(["/portal/inventory/upload"], "can_add"), checkMenuAccess("Upload Device"), excelUpload.single("file"), ctrl.VerifyUploadDeviceData);

/**
 * @swagger
 * /api/Device/BulkUploadDevice:
 *   post:
 *     summary: Import devices from a validated Excel upload
 *     description: Inserts valid unique devices from the Excel file. Option IDs can be sent in form-data or query parameters.
 *     tags: [Device Master]
 *     security:
 *       - bearerAuth: []
 *     requestBody:
 *       required: true
 *       content:
 *         multipart/form-data:
 *           schema:
 *             type: object
 *             required: [file, fk_make_id, fk_model_id, fk_sim_type_id, backend_id]
 *             properties:
 *               file:
 *                 type: string
 *                 format: binary
 *               fk_make_id:
 *                 type: integer
 *                 example: 1
 *               fk_model_id:
 *                 type: integer
 *                 example: 1
 *               fk_sim_type_id:
 *                 type: integer
 *                 example: 1
 *               backend_id:
 *                 type: integer
 *                 example: 1
 *               company_id:
 *                 type: string
 *                 format: uuid
 *               user_id:
 *                 type: string
 *                 format: uuid
 *     responses:
 *       201:
 *         description: Devices inserted successfully
 *       400:
 *         description: Missing file, invalid upload options, or no valid devices
 *       401:
 *         description: Unauthorized
 *       403:
 *         description: Forbidden - Missing menu access
 *       500:
 *         description: Internal server error
 */
router.post("/BulkUploadDevice", requireStaffPermission(["/portal/inventory/upload"], "can_add"), checkMenuAccess("Upload Device", "can_add"), excelUpload.single("file"), ctrl.BulkUploadDevice);

/**
 * @swagger
 * /api/Device/SingleUploadDevice:
 *   post:
 *     summary: Add a single unassigned stock device
 *     tags: [Device Master]
 *     security:
 *       - bearerAuth: []
 *     requestBody:
 *       required: true
 *       content:
 *         application/json:
 *           schema:
 *             type: object
 *             required: [uid, imei, iccid, fk_make_id, fk_model_id, fk_sim_type_id, backend_id]
 *             properties:
 *               uid:
 *                 type: string
 *                 example: "SKY1234567890"
 *               imei:
 *                 type: string
 *                 example: "865432109876543"
 *               iccid:
 *                 type: string
 *                 example: "89910009012345678901"
 *               fk_make_id:
 *                 type: integer
 *                 example: 1
 *               fk_model_id:
 *                 type: integer
 *                 example: 1
 *               fk_sim_type_id:
 *                 type: integer
 *                 example: 1
 *               backend_id:
 *                 type: integer
 *                 example: 1
 *     responses:
 *       201:
 *         description: Device added successfully
 *       400:
 *         description: Validation failed for options or UID/IMEI/ICCID format
 *       401:
 *         description: Unauthorized
 *       403:
 *         description: Forbidden - Missing menu access
 *       409:
 *         description: Duplicate UID, IMEI, or ICCID
 *       500:
 *         description: Internal server error
 */
router.post("/SingleUploadDevice", requireStaffPermission(["/portal/inventory/upload"], "can_add"), checkMenuAccess("Upload Device", "can_add"), ctrl.SingleUploadDevice);

router.post("/UpdateStockDevice",
  requireMenuPermission(["/portal/inventory/upload"], "can_edit"),
  ctrl.UpdateStockDevice);
/**
 * @swagger
 * /api/Device/SetStockDeviceStatus:
 *   post:
 *     summary: Make an unassigned stock device active or inactive
 *     description: An inactive device is not counted as stock and cannot be sent for an order.
 *     tags: [Device]
 *     security:
 *       - bearerAuth: []
 *     requestBody:
 *       required: true
 *       content:
 *         application/json:
 *           schema:
 *             type: object
 *             required: [device_id, is_active]
 *             properties:
 *               device_id:
 *                 type: integer
 *                 example: 1
 *               is_active:
 *                 type: boolean
 *                 example: false
 *     responses:
 *       200:
 *         description: Status changed
 *       409:
 *         description: Device is assigned, fitted or already has this status
 */
router.post("/SetStockDeviceStatus",
  requireMenuPermission(["/portal/inventory/upload"], "can_edit"),
  ctrl.SetStockDeviceStatus);
router.post("/DeleteStockDevice",
  requireMenuPermission(["/portal/inventory/upload"], "can_delete"),
  ctrl.DeleteStockDevice);

export default router;
