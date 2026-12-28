import { Router } from "express";
import { requireMenuPermission } from "../../middleware/requireMenuPermission.js";
import { checkMenuAccess, portalAuth, requireStaffPermission } from "../../middleware/portalAuth.js";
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
router.post("/InventoryDashboard", requireStaffPermission(["/portal/inventory/stock"]), ctrl.InventoryDashboard);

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
router.post("/ExportInventory", requireStaffPermission(["/portal/inventory/stock"]), checkMenuAccess("Inventory"), ctrl.ExportInventory);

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
router.get("/TransferChildren", requireStaffPermission(["/portal/inventory/stock"], "can_edit"), checkMenuAccess("Inventory", "can_edit"), ctrl.InventoryTransferChildren);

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
router.post("/TransferAvailableInventory", requireStaffPermission(["/portal/inventory/stock"], "can_edit"), checkMenuAccess("Inventory", "can_edit"), ctrl.TransferAvailableInventory);

/**
 * @swagger
 * /api/Inventory/DelinkAssignedInventory:
 *   post:
 *     summary: Return assigned devices to the assigning owner's Available inventory
 *     tags: [Inventory]
 *     security:
 *       - bearerAuth: []
 *     requestBody:
 *       required: true
 *       content:
 *         application/json:
 *           schema:
 *             type: object
 *             required: [deviceIds]
 *             properties:
 *               deviceIds:
 *                 type: array
 *                 minItems: 1
 *                 maxItems: 100
 *                 items:
 *                   type: integer
 *     responses:
 *       200:
 *         description: Selected devices moved to Available
 *       400:
 *         description: Invalid device selection
 *       403:
 *         description: Inventory edit permission required
 *       409:
 *         description: A device is outside scope or its assignment changed
 */
router.post("/DelinkAssignedInventory",
  requireMenuPermission(["/portal/inventory/stock"], "can_edit"),
  ctrl.DelinkAssignedInventory);

export default router;
