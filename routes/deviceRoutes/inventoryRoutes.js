import { Router } from "express";
import { checkMenuAccess, portalAuth } from "../../middleware/portalAuth.js";
import { excelUpload } from "../../utils/portalHelpers.js";
import * as ctrl from "../../controller/deviceController/inventoryController.js";

const router = Router();
router.use(...portalAuth);

/**
 * @swagger
 * tags:
 *   name: Inventory
 *   description: Device and SIM inventory dashboards, exports, and transfers
 */

/**
 * @swagger
 * /api/Inventory/InventoryDashboard:
 *   post:
 *     summary: Fetch company-scoped inventory dashboard metrics and paginated devices
 *     tags: [Inventory]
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
 *               ReportTypeId:
 *                 type: integer
 *                 enum: [1, 2, 3]
 *                 description: "1 = All, 2 = Allocated, 3 = Unallocated"
 *                 example: 1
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
 *         description: Inventory dashboard fetched
 *       400:
 *         description: Invalid inventory filters
 *       401:
 *         description: Unauthorized
 *       500:
 *         description: Internal server error
 */
router.post("/InventoryDashboard", ctrl.InventoryDashboard);

/**
 * @swagger
 * /api/Inventory/ExportInventory:
 *   post:
 *     summary: Export filtered inventory list as an Excel workbook
 *     tags: [Inventory]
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
 *               ReportTypeId:
 *                 type: integer
 *                 enum: [1, 2, 3]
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
 *         description: Excel file (inventory.xlsx)
 *       400:
 *         description: Invalid inventory filters
 *       401:
 *         description: Unauthorized
 *       403:
 *         description: Forbidden - Missing menu access
 *       500:
 *         description: Internal server error
 */
router.post("/ExportInventory", checkMenuAccess("Inventory"), ctrl.ExportInventory);

/**
 * @swagger
 * /api/Inventory/TransferInventory:
 *   post:
 *     summary: Transfer devices between company user accounts
 *     tags: [Inventory]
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
 *               required: [device_id, to_user_id]
 *               properties:
 *                 device_id:
 *                   type: integer
 *                   example: 101
 *                 to_user_id:
 *                   type: string
 *                   format: uuid
 *     responses:
 *       200:
 *         description: Inventory transferred successfully
 *       401:
 *         description: Unauthorized
 *       500:
 *         description: Internal server error
 */
router.post("/TransferInventory", ctrl.TransferInventory);

/**
 * @swagger
 * /api/Inventory/TransferChildren:
 *   get:
 *     summary: List active direct child users eligible to receive available inventory
 *     tags: [Inventory]
 *     security:
 *       - bearerAuth: []
 *     responses:
 *       200:
 *         description: Child users fetched
 *       401:
 *         description: Unauthorized
 *       403:
 *         description: Forbidden - Missing menu edit access
 *       500:
 *         description: Internal server error
 */
router.get("/TransferChildren", checkMenuAccess("Inventory", "can_edit"), ctrl.InventoryTransferChildren);

/**
 * @swagger
 * /api/Inventory/TransferAvailableInventory:
 *   post:
 *     summary: Transfer up to 100 unassigned devices to a direct child user
 *     tags: [Inventory]
 *     security:
 *       - bearerAuth: []
 *     requestBody:
 *       required: true
 *       content:
 *         application/json:
 *           schema:
 *             type: object
 *             required: [deviceIds, toUserId]
 *             properties:
 *               deviceIds:
 *                 type: array
 *                 maxItems: 100
 *                 items:
 *                   type: integer
 *                 example: [101, 102]
 *               toUserId:
 *                 type: string
 *                 format: uuid
 *     responses:
 *       200:
 *         description: Inventory transferred successfully
 *       400:
 *         description: Invalid deviceIds or destination user
 *       401:
 *         description: Unauthorized
 *       403:
 *         description: Forbidden - Missing menu edit access or inventory access denied
 *       404:
 *         description: Active direct child user not found
 *       409:
 *         description: Selected devices unavailable or already changed
 *       500:
 *         description: Internal server error
 */
router.post("/TransferAvailableInventory", checkMenuAccess("Inventory", "can_edit"), ctrl.TransferAvailableInventory);

/**
 * @swagger
 * /api/Inventory/TransferInventoryByList/{toUserId}:
 *   post:
 *     summary: Transfer inventory to a target user by ICCID list
 *     tags: [Inventory]
 *     security:
 *       - bearerAuth: []
 *     parameters:
 *       - in: path
 *         name: toUserId
 *         required: true
 *         schema:
 *           type: string
 *           format: uuid
 *     requestBody:
 *       required: true
 *       content:
 *         application/json:
 *           schema:
 *             type: object
 *             properties:
 *               iccidList:
 *                 type: array
 *                 items:
 *                   type: string
 *                 example: ["89910009012345678901"]
 *               numbers:
 *                 type: array
 *                 items:
 *                   type: string
 *               fromUserId:
 *                 type: string
 *                 format: uuid
 *     responses:
 *       200:
 *         description: Transfer by list completed
 *       400:
 *         description: List is empty, exceeds 5000 items, or missing to_user_id
 *       401:
 *         description: Unauthorized
 *       403:
 *         description: Target user belongs to another company
 *       404:
 *         description: Target user not found
 *       500:
 *         description: Internal server error
 */
router.post("/TransferInventoryByList/:toUserId", ctrl.TransferInventoryByList);

/**
 * @swagger
 * /api/Inventory/TransferInventoryByList/{fromUserId}/{toUserId}:
 *   post:
 *     summary: Transfer inventory from a source user to a target user by ICCID list
 *     tags: [Inventory]
 *     security:
 *       - bearerAuth: []
 *     parameters:
 *       - in: path
 *         name: fromUserId
 *         required: true
 *         schema:
 *           type: string
 *           format: uuid
 *       - in: path
 *         name: toUserId
 *         required: true
 *         schema:
 *           type: string
 *           format: uuid
 *     requestBody:
 *       required: true
 *       content:
 *         application/json:
 *           schema:
 *             type: object
 *             properties:
 *               iccidList:
 *                 type: array
 *                 items:
 *                   type: string
 *                 example: ["89910009012345678901"]
 *               numbers:
 *                 type: array
 *                 items:
 *                   type: string
 *     responses:
 *       200:
 *         description: Transfer by list completed
 *       400:
 *         description: List is empty or exceeds 5000 items
 *       401:
 *         description: Unauthorized
 *       403:
 *         description: Target user belongs to another company
 *       404:
 *         description: Target user not found
 *       500:
 *         description: Internal server error
 */
router.post("/TransferInventoryByList/:fromUserId/:toUserId", ctrl.TransferInventoryByList);

/**
 * @swagger
 * /api/Inventory/GetSimStatusDashboard:
 *   get:
 *     summary: Fetch SIM status summary counts
 *     tags: [Inventory]
 *     security:
 *       - bearerAuth: []
 *     parameters:
 *       - in: query
 *         name: sim_type_id
 *         required: false
 *         schema:
 *           type: integer
 *         example: 1
 *     responses:
 *       200:
 *         description: SIM status dashboard fetched
 *       401:
 *         description: Unauthorized
 *       500:
 *         description: Internal server error
 */
router.get("/GetSimStatusDashboard", ctrl.GetSimStatusDashboard);

/**
 * @swagger
 * /api/Inventory/SimInventoryDashboard:
 *   post:
 *     summary: Fetch detailed SIM inventory dashboard with status and profile info
 *     tags: [Inventory]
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
 *               sim_type_id:
 *                 type: integer
 *                 example: 1
 *               SimStatusType:
 *                 type: integer
 *                 example: 5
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
 *         description: SIM inventory dashboard fetched
 *       401:
 *         description: Unauthorized
 *       500:
 *         description: Internal server error
 */
router.post("/SimInventoryDashboard", ctrl.SimInventoryDashboard);

/**
 * @swagger
 * /api/Inventory/BulkTransferValidate:
 *   post:
 *     summary: Validate bulk inventory transfer items before execution
 *     tags: [Inventory]
 *     security:
 *       - bearerAuth: []
 *     requestBody:
 *       required: true
 *       content:
 *         application/json:
 *           schema:
 *             type: object
 *             required: [iccidList]
 *             properties:
 *               to_user_id:
 *                 type: string
 *                 format: uuid
 *               iccidList:
 *                 type: array
 *                 items:
 *                   type: object
 *                   required: [iccid]
 *                   properties:
 *                     iccid:
 *                       type: string
 *                       example: "865432109876543"
 *     responses:
 *       200:
 *         description: All devices validated
 *       400:
 *         description: Validation failed for some devices
 *       401:
 *         description: Unauthorized
 *       500:
 *         description: Internal server error
 */
router.post("/BulkTransferValidate", ctrl.BulkTransferValidate);

/**
 * @swagger
 * /api/Inventory/BulkTransferExecute:
 *   post:
 *     summary: Execute bulk inventory transfer to a destination user
 *     tags: [Inventory]
 *     security:
 *       - bearerAuth: []
 *     requestBody:
 *       required: true
 *       content:
 *         application/json:
 *           schema:
 *             type: object
 *             required: [to_user_id, iccidList]
 *             properties:
 *               to_user_id:
 *                 type: string
 *                 format: uuid
 *               iccidList:
 *                 type: array
 *                 items:
 *                   type: object
 *                   required: [iccid]
 *                   properties:
 *                     iccid:
 *                       type: string
 *                       example: "865432109876543"
 *     responses:
 *       200:
 *         description: Devices bulk transferred
 *       400:
 *         description: to_user_id and iccidList are required
 *       401:
 *         description: Unauthorized
 *       500:
 *         description: Internal server error
 */
router.post("/BulkTransferExecute", ctrl.BulkTransferExecute);

/**
 * @swagger
 * /api/Inventory/BulkUploadDeviceByIMEI:
 *   post:
 *     summary: Bulk lookup/assign devices by IMEI from an Excel upload
 *     tags: [Inventory]
 *     security:
 *       - bearerAuth: []
 *     parameters:
 *       - in: query
 *         name: user_id
 *         required: false
 *         schema:
 *           type: string
 *           format: uuid
 *       - in: query
 *         name: customer_id
 *         required: false
 *         schema:
 *           type: string
 *           format: uuid
 *     requestBody:
 *       required: true
 *       content:
 *         multipart/form-data:
 *           schema:
 *             type: object
 *             required: [file]
 *             properties:
 *               file:
 *                 type: string
 *                 format: binary
 *               user_id:
 *                 type: string
 *                 format: uuid
 *               customer_id:
 *                 type: string
 *                 format: uuid
 *     responses:
 *       200:
 *         description: Bulk IMEI lookup/upload completed
 *       400:
 *         description: File is required or no IMEIs found
 *       401:
 *         description: Unauthorized
 *       500:
 *         description: Internal server error
 */
router.post("/BulkUploadDeviceByIMEI", excelUpload.single("file"), ctrl.BulkUploadDeviceByIMEI);

export default router;
