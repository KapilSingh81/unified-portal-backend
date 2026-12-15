import { Router } from "express";
import { portalAuth } from "../../middleware/portalAuth.js";
import * as ctrl from "../../controller/simController/simWhitelistController.js";

const router = Router();
router.use(...portalAuth);

/**
 * @swagger
 * tags:
 *   name: SIM Whitelist
 *   description: SIM IP/MSISDN whitelist validation, submission, profile, and request tracking APIs
 */

/**
 * @swagger
 * /api/Whitelist/GenerateSimWhiteRequest:
 *   post:
 *     summary: Validate ICCIDs and generate a SIM IP/MSISDN whitelist preview
 *     tags: [SIM Whitelist]
 *     security:
 *       - bearerAuth: []
 *     requestBody:
 *       required: true
 *       content:
 *         application/json:
 *           schema:
 *             type: object
 *             required: [iccidRequests]
 *             properties:
 *               userId:
 *                 type: string
 *                 format: uuid
 *               iccidRequests:
 *                 type: array
 *                 items:
 *                   type: object
 *                   required: [iccid]
 *                   properties:
 *                     iccid:
 *                       type: string
 *                       example: "89910009012345678901"
 *     responses:
 *       200:
 *         description: Whitelist preview ready
 *       400:
 *         description: Invalid userId/iccidRequests or some ICCIDs failed validation
 *       401:
 *         description: Unauthorized
 *       500:
 *         description: Internal server error
 */
router.post("/GenerateSimWhiteRequest", ctrl.GenerateSimWhiteRequest);

/**
 * @swagger
 * /api/Whitelist/PostSimWhiteRequest:
 *   post:
 *     summary: Submit validated SIM whitelist items to create a parent/child whitelist batch
 *     tags: [SIM Whitelist]
 *     security:
 *       - bearerAuth: []
 *     requestBody:
 *       required: true
 *       content:
 *         application/json:
 *           schema:
 *             type: object
 *             required: [postData]
 *             properties:
 *               userId:
 *                 type: string
 *                 format: uuid
 *               postData:
 *                 type: array
 *                 items:
 *                   type: object
 *                   required: [iccid, is_valid]
 *                   properties:
 *                     iccid:
 *                       type: string
 *                     fk_user_id:
 *                       type: string
 *                       format: uuid
 *                     deviceImei:
 *                       type: string
 *                     PlanName:
 *                       type: string
 *                     Sim_Profile:
 *                       type: string
 *                     IP1:
 *                       type: string
 *                     IP2:
 *                       type: string
 *                     IP3:
 *                       type: string
 *                     IP4:
 *                       type: string
 *                     Mob_1:
 *                       type: string
 *                     Mob_2:
 *                       type: string
 *                     Mob_3:
 *                       type: string
 *                     Mob_4:
 *                       type: string
 *                     is_valid:
 *                       type: boolean
 *                       example: true
 *     responses:
 *       201:
 *         description: Whitelist request submitted
 *       400:
 *         description: No valid items to submit
 *       401:
 *         description: Unauthorized
 *       500:
 *         description: Internal server error
 */
router.post("/PostSimWhiteRequest", ctrl.PostSimWhiteRequest);

/**
 * @swagger
 * /api/Whitelist/GetSimWhiteRequest:
 *   post:
 *     summary: List SIM whitelist parent batches with nested child records
 *     tags: [SIM Whitelist]
 *     security:
 *       - bearerAuth: []
 *     requestBody:
 *       required: false
 *       content:
 *         application/json:
 *           schema:
 *             type: object
 *             properties:
 *               page:
 *                 type: integer
 *                 example: 1
 *               pageSize:
 *                 type: integer
 *                 example: 20
 *               fk_customer_id:
 *                 type: string
 *                 format: uuid
 *               from_date:
 *                 type: string
 *                 format: date
 *               to_date:
 *                 type: string
 *                 format: date
 *               search:
 *                 type: string
 *     responses:
 *       200:
 *         description: Whitelist requests fetched
 *       401:
 *         description: Unauthorized
 *       500:
 *         description: Internal server error
 */
router.post("/GetSimWhiteRequest", ctrl.GetSimWhiteRequest);

/**
 * @swagger
 * /api/Whitelist/RejectRequest:
 *   get:
 *     summary: Reject a pending SIM whitelist child request
 *     tags: [SIM Whitelist]
 *     security:
 *       - bearerAuth: []
 *     parameters:
 *       - in: query
 *         name: parentId
 *         required: true
 *         schema:
 *           type: integer
 *         example: 10
 *       - in: query
 *         name: childId
 *         required: true
 *         schema:
 *           type: integer
 *         example: 25
 *     responses:
 *       200:
 *         description: Whitelist request rejected
 *       400:
 *         description: Cannot reject a request that has been processed by API
 *       401:
 *         description: Unauthorized
 *       404:
 *         description: Whitelist child request not found
 *       500:
 *         description: Internal server error
 */
router.get("/RejectRequest", ctrl.RejectRequest);

/**
 * @swagger
 * /api/Whitelist/GetWhiteListCustomerProfile:
 *   get:
 *     summary: Fetch default IP/MSISDN whitelist profiles for accessible customer accounts
 *     tags: [SIM Whitelist]
 *     security:
 *       - bearerAuth: []
 *     responses:
 *       200:
 *         description: Whitelist customer profiles fetched
 *       401:
 *         description: Unauthorized
 *       500:
 *         description: Internal server error
 */
router.get("/GetWhiteListCustomerProfile", ctrl.GetWhiteListCustomerProfile);

/**
 * @swagger
 * /api/Whitelist/UpdateWhiteListing:
 *   post:
 *     summary: Create or update default IP/MSISDN whitelist configuration for a user
 *     tags: [SIM Whitelist]
 *     security:
 *       - bearerAuth: []
 *     requestBody:
 *       required: true
 *       content:
 *         application/json:
 *           schema:
 *             type: object
 *             required: [Mob_2]
 *             properties:
 *               user_key_id:
 *                 type: string
 *                 format: uuid
 *               IP1:
 *                 type: string
 *               IP2:
 *                 type: string
 *               IP3:
 *                 type: string
 *               IP4:
 *                 type: string
 *               Mob_1:
 *                 type: string
 *               Mob_2:
 *                 type: string
 *                 example: "9876543210"
 *               Mob_3:
 *                 type: string
 *               Mob_4:
 *                 type: string
 *     responses:
 *       200:
 *         description: Whitelist updated
 *       201:
 *         description: Whitelist created
 *       400:
 *         description: Mob_2 is required
 *       401:
 *         description: Unauthorized
 *       403:
 *         description: Access denied
 *       404:
 *         description: User not found
 *       500:
 *         description: Internal server error
 */
router.post("/UpdateWhiteListing", ctrl.UpdateWhiteListing);

/**
 * @swagger
 * /api/Whitelist/GetSimWhiteRequestParent:
 *   post:
 *     summary: List SIM whitelist parent request batches
 *     tags: [SIM Whitelist]
 *     security:
 *       - bearerAuth: []
 *     requestBody:
 *       required: false
 *       content:
 *         application/json:
 *           schema:
 *             type: object
 *             properties:
 *               page:
 *                 type: integer
 *                 example: 1
 *               pageSize:
 *                 type: integer
 *                 example: 20
 *               fk_customer_id:
 *                 type: string
 *                 format: uuid
 *               request_status:
 *                 type: string
 *               from_date:
 *                 type: string
 *                 format: date
 *               to_date:
 *                 type: string
 *                 format: date
 *               search:
 *                 type: string
 *     responses:
 *       200:
 *         description: Whitelist parents fetched
 *       401:
 *         description: Unauthorized
 *       500:
 *         description: Internal server error
 */
router.post("/GetSimWhiteRequestParent", ctrl.GetSimWhiteRequestParent);

/**
 * @swagger
 * /api/Whitelist/GetSimWhiteRequestChild:
 *   post:
 *     summary: List SIM whitelist child records created by the current user (v1)
 *     tags: [SIM Whitelist]
 *     security:
 *       - bearerAuth: []
 *     requestBody:
 *       required: false
 *       content:
 *         application/json:
 *           schema:
 *             type: object
 *             properties:
 *               page:
 *                 type: integer
 *                 example: 1
 *               pageSize:
 *                 type: integer
 *                 example: 20
 *               fk_customer_id:
 *                 type: string
 *                 format: uuid
 *               request_status:
 *                 type: string
 *               from_date:
 *                 type: string
 *                 format: date
 *               to_date:
 *                 type: string
 *                 format: date
 *               search:
 *                 type: string
 *     responses:
 *       200:
 *         description: Whitelist children fetched
 *       401:
 *         description: Unauthorized
 *       500:
 *         description: Internal server error
 */
router.post("/GetSimWhiteRequestChild", ctrl.GetSimWhiteRequestChild);

/**
 * @swagger
 * /api/Whitelist/GetSimWhiteRequestChildV2:
 *   post:
 *     summary: List SIM whitelist child records with admin company-wide visibility (v2)
 *     tags: [SIM Whitelist]
 *     security:
 *       - bearerAuth: []
 *     requestBody:
 *       required: false
 *       content:
 *         application/json:
 *           schema:
 *             type: object
 *             properties:
 *               page:
 *                 type: integer
 *                 example: 1
 *               pageSize:
 *                 type: integer
 *                 example: 20
 *               fk_customer_id:
 *                 type: string
 *                 format: uuid
 *               request_status:
 *                 type: string
 *               from_date:
 *                 type: string
 *                 format: date
 *               to_date:
 *                 type: string
 *                 format: date
 *               search:
 *                 type: string
 *     responses:
 *       200:
 *         description: Whitelist children V2 fetched
 *       401:
 *         description: Unauthorized
 *       500:
 *         description: Internal server error
 */
router.post("/GetSimWhiteRequestChildV2", ctrl.GetSimWhiteRequestChildV2);

export default router;
