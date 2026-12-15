import { Router } from "express";
import { portalAuth } from "../../middleware/portalAuth.js";
import * as ctrl from "../../controller/simController/taisysBulkController.js";

const router = Router();
router.use(...portalAuth);

/**
 * @swagger
 * tags:
 *   name: Taisys Bulk
 *   description: Taisys bulk SIM request verification, creation, listing, and status APIs
 */

/**
 * @swagger
 * /api/TaisysBulk/GenerateTaisysBulkRequestVerify:
 *   post:
 *     summary: Verify ICCIDs, plan configuration, and wallet balance before creating a Taisys bulk request
 *     tags: [Taisys Bulk]
 *     security:
 *       - bearerAuth: []
 *     requestBody:
 *       required: true
 *       content:
 *         application/json:
 *           schema:
 *             type: object
 *             required:
 *               - fk_plan_category_id
 *               - fk_plan_sub_category_id
 *               - fk_device_category_id
 *               - fk_device_subcategory_id
 *               - fk_backend_id
 *               - fk_sim_profile_id
 *               - fk_sim_type_id
 *               - action_name
 *               - child_request
 *             properties:
 *               fk_plan_category_id:
 *                 type: integer
 *                 example: 1
 *               fk_plan_sub_category_id:
 *                 type: integer
 *                 example: 1
 *               fk_device_category_id:
 *                 type: integer
 *                 example: 1
 *               fk_device_subcategory_id:
 *                 type: integer
 *                 example: 1
 *               fk_backend_id:
 *                 type: integer
 *                 example: 1
 *               fk_sim_profile_id:
 *                 type: integer
 *                 example: 1
 *               fk_sim_type_id:
 *                 type: integer
 *                 example: 1
 *               action_name:
 *                 type: string
 *                 example: "OP"
 *               validity:
 *                 type: integer
 *                 example: 12
 *               created_by:
 *                 type: string
 *                 format: uuid
 *               owner_id:
 *                 type: string
 *                 format: uuid
 *               child_request:
 *                 type: array
 *                 items:
 *                   type: object
 *                   required: [request_iccid]
 *                   properties:
 *                     request_iccid:
 *                       type: string
 *                       example: "89910009012345678901"
 *     responses:
 *       200:
 *         description: Validation passed
 *       400:
 *         description: Invalid master IDs, insufficient wallet balance, or invalid ICCIDs
 *       401:
 *         description: Unauthorized
 *       500:
 *         description: Internal server error
 */
router.post("/GenerateTaisysBulkRequestVerify", ctrl.GenerateTaisysBulkRequestVerify);

/**
 * @swagger
 * /api/TaisysBulk/GenerateTaisysBulkRequest:
 *   post:
 *     summary: Create a Taisys bulk SIM request and queue child activation requests
 *     tags: [Taisys Bulk]
 *     security:
 *       - bearerAuth: []
 *     requestBody:
 *       required: true
 *       content:
 *         application/json:
 *           schema:
 *             type: object
 *             required:
 *               - fk_plan_category_id
 *               - fk_plan_sub_category_id
 *               - fk_device_category_id
 *               - fk_device_subcategory_id
 *               - fk_backend_id
 *               - fk_sim_profile_id
 *               - fk_sim_type_id
 *               - action_name
 *               - child_request
 *             properties:
 *               fk_plan_category_id:
 *                 type: integer
 *                 example: 1
 *               fk_plan_sub_category_id:
 *                 type: integer
 *                 example: 1
 *               fk_device_category_id:
 *                 type: integer
 *                 example: 1
 *               fk_device_subcategory_id:
 *                 type: integer
 *                 example: 1
 *               fk_backend_id:
 *                 type: integer
 *                 example: 1
 *               fk_sim_profile_id:
 *                 type: integer
 *                 example: 1
 *               fk_sim_type_id:
 *                 type: integer
 *                 example: 1
 *               action_name:
 *                 type: string
 *                 example: "OP"
 *               validity:
 *                 type: integer
 *                 example: 12
 *               created_by:
 *                 type: string
 *                 format: uuid
 *               owner_id:
 *                 type: string
 *                 format: uuid
 *               child_request:
 *                 type: array
 *                 items:
 *                   type: object
 *                   required: [request_iccid]
 *                   properties:
 *                     request_iccid:
 *                       type: string
 *                       example: "89910009012345678901"
 *     responses:
 *       201:
 *         description: Taisys bulk request created
 *       400:
 *         description: Verification failed
 *       401:
 *         description: Unauthorized
 *       500:
 *         description: Internal server error
 */
router.post("/GenerateTaisysBulkRequest", ctrl.GenerateTaisysBulkRequest);

/**
 * @swagger
 * /api/TaisysBulk/GetTaisysBulkRequestList:
 *   post:
 *     summary: List Taisys bulk SIM requests within a date range
 *     tags: [Taisys Bulk]
 *     security:
 *       - bearerAuth: []
 *     requestBody:
 *       required: true
 *       content:
 *         application/json:
 *           schema:
 *             type: object
 *             required: [from_date, to_date]
 *             properties:
 *               from_date:
 *                 type: string
 *                 format: date
 *                 example: "2025-01-01"
 *               to_date:
 *                 type: string
 *                 format: date
 *                 example: "2025-01-31"
 *     responses:
 *       200:
 *         description: Taisys bulk requests fetched
 *       401:
 *         description: Unauthorized
 *       500:
 *         description: Internal server error
 */
router.post("/GetTaisysBulkRequestList", ctrl.GetTaisysBulkRequestList);

/**
 * @swagger
 * /api/TaisysBulk/GetTaisysSimStatus/{iccid}:
 *   get:
 *     summary: Fetch Taisys SIM details by ICCID
 *     tags: [Taisys Bulk]
 *     security:
 *       - bearerAuth: []
 *     parameters:
 *       - in: path
 *         name: iccid
 *         required: true
 *         schema:
 *           type: string
 *         example: "89910009012345678901"
 *     responses:
 *       200:
 *         description: Taisys SIM details fetched
 *       401:
 *         description: Unauthorized
 *       500:
 *         description: Internal server error
 */
router.get("/GetTaisysSimStatus/:iccid", ctrl.GetTaisysSimStatus);

/**
 * @swagger
 * /api/TaisysBulk/GetTaisyRequestStatus/{requestNo}:
 *   get:
 *     summary: Fetch Taisys request status by request number
 *     tags: [Taisys Bulk]
 *     security:
 *       - bearerAuth: []
 *     parameters:
 *       - in: path
 *         name: requestNo
 *         required: true
 *         schema:
 *           type: string
 *         example: "REQ123456"
 *     responses:
 *       200:
 *         description: Taisys request status fetched
 *       401:
 *         description: Unauthorized
 *       500:
 *         description: Internal server error
 */
router.get("/GetTaisyRequestStatus/:requestNo", ctrl.GetTaisyRequestStatus);

export default router;
