import { Router } from "express";
import { requireMenuPermission } from "../../middleware/requireMenuPermission.js";
import { portalAuth } from "../../middleware/portalAuth.js";
import * as ctrl from "../../controller/masterController/gstMasterController.js";

const router = Router();
router.use(...portalAuth);

/**
 * @swagger
 * tags:
 *   name: GST Master
 *   description: GST tax slab configuration APIs
 */

/**
 * @swagger
 * /api/GST/GetGSTList:
 *   get:
 *     summary: Get all GST configurations
 *     tags: [GST Master]
 *     security:
 *       - bearerAuth: []
 *     parameters:
 *       - $ref: '#/components/parameters/pageNo'
 *       - $ref: '#/components/parameters/pageSize'
 *       - $ref: '#/components/parameters/searchText'
 *     responses:
 *       200:
 *         description: GST list fetched successfully
 *       401:
 *         description: Unauthorized
 */
router.get("/GetGSTList", ctrl.GetGSTList);

/**
 * @swagger
 * /api/GST/CreateGST:
 *   post:
 *     summary: Create a new GST rate slab
 *     tags: [GST Master]
 *     security:
 *       - bearerAuth: []
 *     requestBody:
 *       required: true
 *       content:
 *         application/json:
 *           schema:
 *             type: object
 *             required: [GST_NAME, HSN_CODE]
 *             properties:
 *               GST_NAME:
 *                 type: string
 *                 example: GST 18%
 *               HSN_CODE:
 *                 type: string
 *                 example: "85269190"
 *               CGST:
 *                 type: number
 *                 example: 9
 *               SGST:
 *                 type: number
 *                 example: 9
 *               IGST:
 *                 type: number
 *                 example: 18
 *               EFF_DATE:
 *                 type: string
 *                 format: date-time
 *                 example: "2026-01-01T00:00:00.000Z"
 *     responses:
 *       201:
 *         description: GST created successfully
 *       400:
 *         description: GST_NAME and HSN_CODE are required
 *       409:
 *         description: GST slab already exists for this HSN and IGST
 */
router.post("/CreateGST", requireMenuPermission(["/portal/inventory/hsn-master"], "can_add"), ctrl.CreateGST);

/**
 * @swagger
 * /api/GST/UpdateGST:
 *   post:
 *     summary: Update an existing GST rate slab
 *     tags: [GST Master]
 *     security:
 *       - bearerAuth: []
 *     requestBody:
 *       required: true
 *       content:
 *         application/json:
 *           schema:
 *             type: object
 *             required: [Pk_gst_id]
 *             properties:
 *               Pk_gst_id:
 *                 type: integer
 *                 example: 1
 *               GST_NAME:
 *                 type: string
 *                 example: GST 18%
 *               HSN_CODE:
 *                 type: string
 *                 example: "85269190"
 *               CGST:
 *                 type: number
 *                 example: 9
 *               SGST:
 *                 type: number
 *                 example: 9
 *               IGST:
 *                 type: number
 *                 example: 18
 *               EFF_DATE:
 *                 type: string
 *                 format: date-time
 *     responses:
 *       200:
 *         description: GST updated successfully
 *       400:
 *         description: Pk_gst_id is required
 *       404:
 *         description: GST record not found
 *       409:
 *         description: GST slab already exists
 */
router.post("/UpdateGST", requireMenuPermission(["/portal/inventory/hsn-master"], "can_edit"), ctrl.UpdateGST);

router.post("/DeleteGST",
  requireMenuPermission(["/portal/inventory/hsn-master"], "can_delete"),
  ctrl.DeleteGST);

export default router;
