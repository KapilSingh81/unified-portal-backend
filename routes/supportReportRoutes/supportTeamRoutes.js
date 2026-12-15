import { Router } from "express";
import { portalAuth } from "../../middleware/portalAuth.js";
import * as ctrl from "../../controller/supportReportController/supportTeamController.js";

const router = Router();
router.use(...portalAuth);

/**
 * @swagger
 * tags:
 *   name: Support Team
 *   description: Support group and support member management APIs
 */

/**
 * @swagger
 * /api/Support/GetSupportGroupList:
 *   get:
 *     summary: List active support group roles
 *     tags: [Support Team]
 *     security:
 *       - bearerAuth: []
 *     responses:
 *       200:
 *         description: Support groups fetched
 *       401:
 *         description: Unauthorized
 *       500:
 *         description: Internal server error
 */
router.get("/GetSupportGroupList", ctrl.GetSupportGroupList);

/**
 * @swagger
 * /api/Support/GetSupportMemberList/{roleId}:
 *   get:
 *     summary: List support members under a specific role
 *     tags: [Support Team]
 *     security:
 *       - bearerAuth: []
 *     parameters:
 *       - in: path
 *         name: roleId
 *         required: true
 *         schema:
 *           type: string
 *           format: uuid
 *     responses:
 *       200:
 *         description: Support members fetched
 *       401:
 *         description: Unauthorized
 *       500:
 *         description: Internal server error
 */
router.get("/GetSupportMemberList/:roleId", ctrl.GetSupportMemberList);

/**
 * @swagger
 * /api/Support/GetSupportMemberDataFromId/{supportId}:
 *   get:
 *     summary: Get a support member by user ID
 *     tags: [Support Team]
 *     security:
 *       - bearerAuth: []
 *     parameters:
 *       - in: path
 *         name: supportId
 *         required: true
 *         schema:
 *           type: string
 *           format: uuid
 *     responses:
 *       200:
 *         description: Support member fetched
 *       401:
 *         description: Unauthorized
 *       500:
 *         description: Internal server error
 */
router.get("/GetSupportMemberDataFromId/:supportId", ctrl.GetSupportMemberDataFromId);

/**
 * @swagger
 * /api/Support/AddSupportMember:
 *   post:
 *     summary: Add a new support team member
 *     tags: [Support Team]
 *     security:
 *       - bearerAuth: []
 *     requestBody:
 *       required: true
 *       content:
 *         application/json:
 *           schema:
 *             type: object
 *             properties:
 *               role_id:
 *                 type: string
 *                 format: uuid
 *               first_name:
 *                 type: string
 *               FirstName:
 *                 type: string
 *               ContactPersonName:
 *                 type: string
 *               last_name:
 *                 type: string
 *               LastName:
 *                 type: string
 *               contact:
 *                 type: string
 *               MobileNo:
 *                 type: string
 *               email:
 *                 type: string
 *                 format: email
 *               Email:
 *                 type: string
 *                 format: email
 *               user_name:
 *                 type: string
 *               password:
 *                 type: string
 *               org_name:
 *                 type: string
 *               support_group_id:
 *                 type: integer
 *     responses:
 *       201:
 *         description: Support member added
 *       401:
 *         description: Unauthorized
 *       403:
 *         description: Forbidden - Not allowed to add support members
 *       409:
 *         description: Duplicate contact or email
 *       500:
 *         description: Internal server error
 */
router.post("/AddSupportMember", ctrl.AddSupportMember);

/**
 * @swagger
 * /api/Support/UpdateSupportMember:
 *   post:
 *     summary: Update an existing support team member
 *     tags: [Support Team]
 *     security:
 *       - bearerAuth: []
 *     requestBody:
 *       required: true
 *       content:
 *         application/json:
 *           schema:
 *             type: object
 *             properties:
 *               user_id:
 *                 type: string
 *                 format: uuid
 *               supportId:
 *                 type: string
 *                 format: uuid
 *               first_name:
 *                 type: string
 *               FirstName:
 *                 type: string
 *               last_name:
 *                 type: string
 *               LastName:
 *                 type: string
 *               contact:
 *                 type: string
 *               MobileNo:
 *                 type: string
 *               email:
 *                 type: string
 *                 format: email
 *               Email:
 *                 type: string
 *                 format: email
 *               role_id:
 *                 type: string
 *                 format: uuid
 *     responses:
 *       200:
 *         description: Support member updated
 *       401:
 *         description: Unauthorized
 *       404:
 *         description: Support member not found
 *       500:
 *         description: Internal server error
 */
router.post("/UpdateSupportMember", ctrl.UpdateSupportMember);

/**
 * @swagger
 * /api/Support/DeleteSupportMember/{supportId}:
 *   get:
 *     summary: Soft-delete a support team member
 *     tags: [Support Team]
 *     security:
 *       - bearerAuth: []
 *     parameters:
 *       - in: path
 *         name: supportId
 *         required: true
 *         schema:
 *           type: string
 *           format: uuid
 *     responses:
 *       200:
 *         description: Support member deleted
 *       401:
 *         description: Unauthorized
 *       404:
 *         description: Support member not found
 *       500:
 *         description: Internal server error
 */
router.get("/DeleteSupportMember/:supportId", ctrl.DeleteSupportMember);

export default router;
