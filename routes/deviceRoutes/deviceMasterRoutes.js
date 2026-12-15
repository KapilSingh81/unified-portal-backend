import { Router } from "express";
import { checkMenuAccess, portalAuth } from "../../middleware/portalAuth.js";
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
router.post("/GetDeviceList", ctrl.GetDeviceList);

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
router.post("/ExportDeviceList", checkMenuAccess(["Upload Device", "Devices"]), ctrl.ExportDeviceList);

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
 *             required: [file, fk_device_type_id, fk_make_id, fk_model_id, fk_sim_type_id, backend_id]
 *             properties:
 *               file:
 *                 type: string
 *                 format: binary
 *               fk_device_type_id:
 *                 type: integer
 *                 example: 1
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
router.post("/VerifyUploadDeviceData", checkMenuAccess("Upload Device"), excelUpload.single("file"), ctrl.VerifyUploadDeviceData);

/**
 * @swagger
 * /api/Device/UploadDeviceData:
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
 *             required: [file, fk_device_type_id, fk_make_id, fk_model_id, fk_sim_type_id, backend_id]
 *             properties:
 *               file:
 *                 type: string
 *                 format: binary
 *               fk_device_type_id:
 *                 type: integer
 *                 example: 1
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
router.post("/UploadDeviceData", checkMenuAccess("Upload Device", "can_add"), excelUpload.single("file"), ctrl.UploadDeviceData);

/**
 * @swagger
 * /api/Device/AddStockDevice:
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
 *             required: [uid, imei, iccid, fk_device_type_id, fk_make_id, fk_model_id, fk_sim_type_id, backend_id]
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
 *               fk_device_type_id:
 *                 type: integer
 *                 example: 1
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
router.post("/AddStockDevice", checkMenuAccess("Upload Device", "can_add"), ctrl.AddStockDevice);

/**
 * @swagger
 * /api/Device/AddDevice:
 *   post:
 *     summary: Add a single portal device
 *     tags: [Device Master]
 *     security:
 *       - bearerAuth: []
 *     requestBody:
 *       required: true
 *       content:
 *         application/json:
 *           schema:
 *             type: object
 *             required: [uid, imei, iccid]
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
 *               company_id:
 *                 type: string
 *                 format: uuid
 *               user_id:
 *                 type: string
 *                 format: uuid
 *               fk_device_type_id:
 *                 type: integer
 *               fk_device_make_id:
 *                 type: integer
 *               fk_device_model_id:
 *                 type: integer
 *               fk_sim_type_id:
 *                 type: integer
 *               fk_backend_id:
 *                 type: integer
 *               ref_no:
 *                 type: string
 *     responses:
 *       201:
 *         description: Device added successfully
 *       400:
 *         description: Invalid UID, IMEI, or ICCID length
 *       401:
 *         description: Unauthorized
 *       409:
 *         description: Duplicate UID, IMEI, or ICCID
 *       500:
 *         description: Internal server error
 */
router.post("/AddDevice", ctrl.AddDevice);

/**
 * @swagger
 * /api/Device/UpdateDevice:
 *   post:
 *     summary: Update an existing portal device
 *     tags: [Device Master]
 *     security:
 *       - bearerAuth: []
 *     requestBody:
 *       required: true
 *       content:
 *         application/json:
 *           schema:
 *             type: object
 *             required: [device_id, uid, imei, iccid]
 *             properties:
 *               device_id:
 *                 type: integer
 *                 example: 101
 *               uid:
 *                 type: string
 *                 example: "SKY1234567890"
 *               imei:
 *                 type: string
 *                 example: "865432109876543"
 *               iccid:
 *                 type: string
 *                 example: "89910009012345678901"
 *               fk_device_make_id:
 *                 type: integer
 *               fk_device_model_id:
 *                 type: integer
 *               fk_sim_type_id:
 *                 type: integer
 *               fk_backend_id:
 *                 type: integer
 *     responses:
 *       200:
 *         description: Device updated successfully
 *       400:
 *         description: Missing device_id or invalid UID/IMEI/ICCID
 *       401:
 *         description: Unauthorized
 *       404:
 *         description: Device not found
 *       409:
 *         description: Duplicate UID, IMEI, or ICCID
 *       500:
 *         description: Internal server error
 */
router.post("/UpdateDevice", ctrl.UpdateDevice);

/**
 * @swagger
 * /api/Device/GetDeviceSimStatusList:
 *   post:
 *     summary: List device SIM status (v1)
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
 *               PageNumber:
 *                 type: integer
 *                 example: 1
 *               PageSize:
 *                 type: integer
 *                 example: 25
 *     responses:
 *       200:
 *         description: Device SIM status fetched
 *       401:
 *         description: Unauthorized
 *       500:
 *         description: Internal server error
 */
router.post("/GetDeviceSimStatusList", ctrl.GetDeviceSimStatusList);

/**
 * @swagger
 * /api/Device/GetDeviceSimStatusListV2:
 *   post:
 *     summary: List device SIM status (v2)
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
 *               PageNumber:
 *                 type: integer
 *                 example: 1
 *               PageSize:
 *                 type: integer
 *                 example: 25
 *     responses:
 *       200:
 *         description: Device SIM status V2 fetched
 *       401:
 *         description: Unauthorized
 *       500:
 *         description: Internal server error
 */
router.post("/GetDeviceSimStatusListV2", ctrl.GetDeviceSimStatusListV2);

/**
 * @swagger
 * /api/Device/ModifySimInformation:
 *   post:
 *     summary: Sync SIM details by ICCID via external SIM provider
 *     tags: [Device Master]
 *     security:
 *       - bearerAuth: []
 *     parameters:
 *       - in: query
 *         name: iccid
 *         required: false
 *         schema:
 *           type: string
 *         description: SIM ICCID (can alternatively be sent in request body)
 *     requestBody:
 *       required: false
 *       content:
 *         application/json:
 *           schema:
 *             type: object
 *             properties:
 *               iccid:
 *                 type: string
 *                 example: "89910009012345678901"
 *     responses:
 *       200:
 *         description: SIM details synced
 *       401:
 *         description: Unauthorized
 *       500:
 *         description: Internal server error
 */
router.post("/ModifySimInformation", ctrl.ModifySimInformation);

/**
 * @swagger
 * /api/Device/GetUserDeviceInventory:
 *   post:
 *     summary: List user device inventory (standard)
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
 *               PageNumber:
 *                 type: integer
 *                 example: 1
 *               PageSize:
 *                 type: integer
 *                 example: 25
 *     responses:
 *       200:
 *         description: User device inventory fetched
 *       401:
 *         description: Unauthorized
 *       500:
 *         description: Internal server error
 */
router.post("/GetUserDeviceInventory", ctrl.GetUserDeviceInventory);

/**
 * @swagger
 * /api/Device/GetUserDeviceInventoryAll:
 *   post:
 *     summary: List all user device inventory matched by ICCID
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
 *               PageNumber:
 *                 type: integer
 *                 example: 1
 *               PageSize:
 *                 type: integer
 *                 example: 25
 *     responses:
 *       200:
 *         description: All user device inventory fetched
 *       401:
 *         description: Unauthorized
 *       500:
 *         description: Internal server error
 */
router.post("/GetUserDeviceInventoryAll", ctrl.GetUserDeviceInventoryAll);

/**
 * @swagger
 * /api/Device/GetDeviceListByUserHierarchy:
 *   post:
 *     summary: List devices scoped by user hierarchy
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
 *         description: User-scoped device list fetched
 *       401:
 *         description: Unauthorized
 *       500:
 *         description: Internal server error
 */
router.post("/GetDeviceListByUserHierarchy", ctrl.GetDeviceListByUserHierarchy);

/**
 * @swagger
 * /api/Device/DeviceTransfer:
 *   post:
 *     summary: Transfer an order line device to another user account
 *     tags: [Device Master]
 *     security:
 *       - bearerAuth: []
 *     requestBody:
 *       required: true
 *       content:
 *         application/json:
 *           schema:
 *             type: object
 *             required: [id]
 *             properties:
 *               id:
 *                 type: integer
 *                 example: 12
 *               to_user_id:
 *                 type: string
 *                 format: uuid
 *     responses:
 *       200:
 *         description: Device transferred
 *       401:
 *         description: Unauthorized
 *       404:
 *         description: Order line not found
 *       500:
 *         description: Internal server error
 */
router.post("/DeviceTransfer", ctrl.DeviceTransfer);

/**
 * @swagger
 * /api/Device/DeleteDevice:
 *   post:
 *     summary: Soft-delete one or more portal devices
 *     tags: [Device Master]
 *     security:
 *       - bearerAuth: []
 *     requestBody:
 *       required: true
 *       content:
 *         application/json:
 *           schema:
 *             type: array
 *             items:
 *               type: object
 *               required: [device_id]
 *               properties:
 *                 device_id:
 *                   type: integer
 *                   example: 101
 *     responses:
 *       200:
 *         description: Device(s) deleted
 *       401:
 *         description: Unauthorized
 *       404:
 *         description: No matching devices found
 *       500:
 *         description: Internal server error
 */
router.post("/DeleteDevice", ctrl.DeleteDevice);

/**
 * @swagger
 * /api/Device/UnlinkDevice:
 *   post:
 *     summary: Unlink one or more devices from customer/vehicle and reassign to parent
 *     tags: [Device Master]
 *     security:
 *       - bearerAuth: []
 *     requestBody:
 *       required: true
 *       content:
 *         application/json:
 *           schema:
 *             type: array
 *             items:
 *               type: object
 *               required: [device_id]
 *               properties:
 *                 device_id:
 *                   type: integer
 *                   example: 101
 *     responses:
 *       200:
 *         description: Device(s) unlinked
 *       401:
 *         description: Unauthorized
 *       404:
 *         description: No devices unlinked
 *       500:
 *         description: Internal server error
 */
router.post("/UnlinkDevice", ctrl.UnlinkDevice);

/**
 * @swagger
 * /api/Device/UpdateSimProvider:
 *   post:
 *     summary: Update SIM integrator/provider metadata for a device
 *     tags: [Device Master]
 *     security:
 *       - bearerAuth: []
 *     requestBody:
 *       required: true
 *       content:
 *         application/json:
 *           schema:
 *             type: object
 *             required: [device_Id, integrator_code]
 *             properties:
 *               device_Id:
 *                 type: integer
 *                 example: 101
 *               integrator_code:
 *                 type: integer
 *                 example: 1
 *     responses:
 *       200:
 *         description: SIM provider updated
 *       401:
 *         description: Unauthorized
 *       404:
 *         description: SIM not found for device
 *       500:
 *         description: Internal server error
 */
router.post("/UpdateSimProvider", ctrl.UpdateSimProvider);

/**
 * @swagger
 * /api/Device/RemoveDeviceData:
 *   post:
 *     summary: Permanently remove device record data and archive deletion log
 *     tags: [Device Master]
 *     security:
 *       - bearerAuth: []
 *     requestBody:
 *       required: true
 *       content:
 *         application/json:
 *           schema:
 *             type: object
 *             required: [device_id]
 *             properties:
 *               device_id:
 *                 type: integer
 *                 example: 101
 *     responses:
 *       200:
 *         description: Device permanently removed
 *       401:
 *         description: Unauthorized
 *       404:
 *         description: Device not found
 *       500:
 *         description: Internal server error
 */
router.post("/RemoveDeviceData", ctrl.RemoveDeviceData);

/**
 * @swagger
 * /api/Device/ValidateUnlinkDevice:
 *   post:
 *     summary: Validate single/list device unlink ownership eligibility
 *     tags: [Device Master]
 *     security:
 *       - bearerAuth: []
 *     requestBody:
 *       required: true
 *       content:
 *         application/json:
 *           schema:
 *             type: array
 *             items:
 *               type: object
 *               required: [device_id]
 *               properties:
 *                 device_id:
 *                   type: integer
 *                   example: 101
 *                 user_id:
 *                   type: string
 *                   format: uuid
 *     responses:
 *       200:
 *         description: All devices validated for unlink
 *       400:
 *         description: One or more devices failed ownership validation
 *       401:
 *         description: Unauthorized
 *       500:
 *         description: Internal server error
 */
router.post("/ValidateUnlinkDevice", ctrl.ValidateUnlinkDevice);

/**
 * @swagger
 * /api/Device/ValidateUnlinkDeviceBulk:
 *   post:
 *     summary: Validate bulk device unlink eligibility by IMEI list
 *     tags: [Device Master]
 *     security:
 *       - bearerAuth: []
 *     requestBody:
 *       required: true
 *       content:
 *         application/json:
 *           schema:
 *             type: object
 *             required: [imeiList]
 *             properties:
 *               user_id:
 *                 type: string
 *                 format: uuid
 *               imeiList:
 *                 type: array
 *                 items:
 *                   type: object
 *                   required: [imei_no]
 *                   properties:
 *                     imei_no:
 *                       type: string
 *                       example: "865432109876543"
 *     responses:
 *       200:
 *         description: All IMEIs valid
 *       400:
 *         description: Missing imeiList or validation found invalid IMEIs
 *       401:
 *         description: Unauthorized
 *       500:
 *         description: Internal server error
 */
router.post("/ValidateUnlinkDeviceBulk", ctrl.ValidateUnlinkDeviceBulk);

/**
 * @swagger
 * /api/Device/UnlinkDeviceBulk:
 *   post:
 *     summary: Execute bulk device unlink by IMEI list
 *     tags: [Device Master]
 *     security:
 *       - bearerAuth: []
 *     requestBody:
 *       required: true
 *       content:
 *         application/json:
 *           schema:
 *             type: object
 *             required: [imeiList]
 *             properties:
 *               user_id:
 *                 type: string
 *                 format: uuid
 *               imeiList:
 *                 type: array
 *                 items:
 *                   type: object
 *                   required: [imei_no]
 *                   properties:
 *                     imei_no:
 *                       type: string
 *                       example: "865432109876543"
 *     responses:
 *       200:
 *         description: Bulk unlink processed
 *       400:
 *         description: No devices unlinked
 *       401:
 *         description: Unauthorized
 *       500:
 *         description: Internal server error
 */
router.post("/UnlinkDeviceBulk", ctrl.UnlinkDeviceBulk);

export default router;
