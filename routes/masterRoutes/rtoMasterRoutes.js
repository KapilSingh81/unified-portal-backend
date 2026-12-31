import { Router } from "express";
import { requireMenuPermission } from "../../middleware/requireMenuPermission.js";
import { portalAuth } from "../../middleware/portalAuth.js";
import * as ctrl from "../../controller/masterController/rtoMasterController.js";

const router = Router();
router.use(...portalAuth);

/**
 * @swagger
 * tags:
 *   name: RTO Master
 *   description: Regional Transport Office (RTO) master APIs
 */

/**
 * @swagger
 * /api/RTO/RTOList:
 *   post:
 *     summary: List active RTOs optionally filtered by state
 *     tags: [RTO Master]
 *     security:
 *       - bearerAuth: []
 *     requestBody:
 *       required: false
 *       content:
 *         application/json:
 *           schema:
 *             type: object
 *             properties:
 *               pageNo:
 *                 type: integer
 *                 description: "Page to load. Left out: every row as a plain array"
 *               pageSize:
 *                 type: integer
 *               searchText:
 *                 type: string
 *               pk_StateId:
 *                 type: integer
 *                 example: 1
 *     responses:
 *       200:
 *         description: RTOs fetched successfully
 *       401:
 *         description: Unauthorized
 */
router.post("/RTOList", ctrl.RTOList);
/**
 * @swagger
 * /api/RTO/AddRTO:
 *   post:
 *     summary: Add a new RTO master record
 *     tags: [RTO Master]
 *     security:
 *       - bearerAuth: []
 *     requestBody:
 *       required: true
 *       content:
 *         application/json:
 *           schema:
 *             type: object
 *             required: [RTOCode, RTOName, pk_StateId]
 *             properties:
 *               RTOCode:
 *                 type: string
 *                 example: MH12
 *               RTOName:
 *                 type: string
 *                 example: Pune
 *               pk_StateId:
 *                 type: integer
 *                 example: 1
 *               CreatedBy:
 *                 type: string
 *     responses:
 *       201:
 *         description: RTO added successfully
 *       400:
 *         description: RTOCode, RTOName and pk_StateId are required
 *       409:
 *         description: RTO already exists
 */
router.post("/AddRTO", requireMenuPermission(["/portal/fitment/rtos", "/portal/master/location-master"], "can_add"), ctrl.AddRTO);

/**
 * @swagger
 * /api/RTO/UpdateRTO:
 *   post:
 *     summary: Update an existing RTO master record
 *     tags: [RTO Master]
 *     security:
 *       - bearerAuth: []
 *     requestBody:
 *       required: true
 *       content:
 *         application/json:
 *           schema:
 *             type: object
 *             required: [RTOId, RTOName]
 *             properties:
 *               RTOId:
 *                 type: integer
 *                 example: 5
 *               RTOCode:
 *                 type: string
 *                 example: MH12
 *               RTOName:
 *                 type: string
 *                 example: Pune
 *               pk_StateId:
 *                 type: integer
 *                 example: 1
 *               UpdatedBy:
 *                 type: string
 *     responses:
 *       200:
 *         description: RTO updated successfully
 *       400:
 *         description: RTOId and RTOName are required
 *       404:
 *         description: RTO not found
 *       409:
 *         description: RTO already exists
 */
router.post("/UpdateRTO", requireMenuPermission(["/portal/fitment/rtos"], "can_edit"), ctrl.UpdateRTO);

export default router;
