import { Router } from "express";
import { portalAuth } from "../../middleware/portalAuth.js";
import * as ctrl from "../../controller/masterController/authorityPlanMasterController.js";

const router = Router();
router.use(...portalAuth);

/**
 * @swagger
 * tags:
 *   name: Authority Plan Master
 *   description: Regulatory authority plan master APIs
 */

/**
 * @swagger
 * /api/AuthorityPlan/GetAuthorityPlanList:
 *   post:
 *     summary: Get all active authority plans
 *     tags: [Authority Plan Master]
 *     security:
 *       - bearerAuth: []
 *     responses:
 *       200:
 *         description: Authority plans fetched successfully
 *       401:
 *         description: Unauthorized
 */
router.post("/GetAuthorityPlanList", ctrl.GetAuthorityPlanList);

/**
 * @swagger
 * /api/AuthorityPlan/AddAuthorityPlanData:
 *   post:
 *     summary: Add a new authority plan
 *     tags: [Authority Plan Master]
 *     security:
 *       - bearerAuth: []
 *     requestBody:
 *       required: true
 *       content:
 *         application/json:
 *           schema:
 *             type: object
 *             required: [fk_authority_Id, plan_name]
 *             properties:
 *               fk_authority_Id:
 *                 type: integer
 *                 example: 1
 *               plan_name:
 *                 type: string
 *                 example: Standard 1 Year
 *               plan_description:
 *                 type: string
 *                 example: Annual authority compliance plan
 *               plan_rate:
 *                 type: number
 *                 example: 500
 *               validity_in_days:
 *                 type: integer
 *                 example: 365
 *               CreatedBy:
 *                 type: string
 *     responses:
 *       201:
 *         description: Authority plan added successfully
 *       400:
 *         description: fk_authority_Id and plan_name are required
 *       409:
 *         description: Authority plan already exists
 */
router.post("/AddAuthorityPlanData", ctrl.AddAuthorityPlanData);

/**
 * @swagger
 * /api/AuthorityPlan/UpdateAuthorityPlanData:
 *   post:
 *     summary: Update an existing authority plan
 *     tags: [Authority Plan Master]
 *     security:
 *       - bearerAuth: []
 *     requestBody:
 *       required: true
 *       content:
 *         application/json:
 *           schema:
 *             type: object
 *             required: [pk_plan_id, plan_name]
 *             properties:
 *               pk_plan_id:
 *                 type: integer
 *                 example: 1
 *               plan_name:
 *                 type: string
 *                 example: Standard 1 Year
 *               plan_description:
 *                 type: string
 *               plan_rate:
 *                 type: number
 *                 example: 500
 *               validity_in_days:
 *                 type: integer
 *                 example: 365
 *               UpdatedBy:
 *                 type: string
 *     responses:
 *       200:
 *         description: Authority plan updated successfully
 *       400:
 *         description: pk_plan_id and plan_name are required
 *       404:
 *         description: Authority plan not found
 *       409:
 *         description: Authority plan already exists
 */
router.post("/UpdateAuthorityPlanData", ctrl.UpdateAuthorityPlanData);

export default router;
