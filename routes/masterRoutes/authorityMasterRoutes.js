import { Router } from "express";
import { portalAuth } from "../../middleware/portalAuth.js";
import * as ctrl from "../../controller/masterController/authorityMasterController.js";

const router = Router();
router.use(...portalAuth);

/**
 * @swagger
 * tags:
 *   name: Authority Master
 *   description: Regulatory authority master APIs
 */

/**
 * @swagger
 * /api/Authority/GetAuthorityList:
 *   get:
 *     summary: Get all active regulatory authorities
 *     tags: [Authority Master]
 *     security:
 *       - bearerAuth: []
 *     responses:
 *       200:
 *         description: Authorities fetched successfully
 *       401:
 *         description: Unauthorized
 */
router.get("/GetAuthorityList", ctrl.GetAuthorityList);

/**
 * @swagger
 * /api/Authority/AddAuthorityData:
 *   post:
 *     summary: Add a new regulatory authority
 *     tags: [Authority Master]
 *     security:
 *       - bearerAuth: []
 *     requestBody:
 *       required: true
 *       content:
 *         application/json:
 *           schema:
 *             type: object
 *             required: [authority_Name]
 *             properties:
 *               authority_Name:
 *                 type: string
 *                 example: ARAI
 *               pk_city_id:
 *                 type: integer
 *                 example: 10
 *               pk_state_id:
 *                 type: integer
 *                 example: 1
 *               CreatedBy:
 *                 type: string
 *     responses:
 *       201:
 *         description: Authority added successfully
 *       400:
 *         description: authority_Name is required
 *       409:
 *         description: Authority already exists
 */
router.post("/AddAuthorityData", ctrl.AddAuthorityData);

/**
 * @swagger
 * /api/Authority/UpdateAuthorityData:
 *   post:
 *     summary: Update an existing regulatory authority
 *     tags: [Authority Master]
 *     security:
 *       - bearerAuth: []
 *     requestBody:
 *       required: true
 *       content:
 *         application/json:
 *           schema:
 *             type: object
 *             required: [authority_Id, authority_Name]
 *             properties:
 *               authority_Id:
 *                 type: integer
 *                 example: 1
 *               authority_Name:
 *                 type: string
 *                 example: ARAI
 *               Activated:
 *                 type: integer
 *                 example: 1
 *               Deleted:
 *                 type: integer
 *                 example: 0
 *               pk_state_id:
 *                 type: integer
 *                 example: 1
 *               pk_city_id:
 *                 type: integer
 *                 example: 10
 *               UpdatedBy:
 *                 type: string
 *     responses:
 *       200:
 *         description: Authority updated successfully
 *       400:
 *         description: authority_Id and authority_Name are required
 *       404:
 *         description: Authority not found
 *       409:
 *         description: Authority already exists
 */
router.post("/UpdateAuthorityData", ctrl.UpdateAuthorityData);

export default router;
