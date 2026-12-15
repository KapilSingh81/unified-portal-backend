import { Router } from "express";
import { portalAuth } from "../../middleware/portalAuth.js";
import * as ctrl from "../../controller/simController/simRequestController.js";

const router = Router();
router.use(...portalAuth);

/**
 * @swagger
 * tags:
 *   name: SIM Request
 *   description: SIM plan rates, Taisys activation/renewal requests, status sync, and scheduler APIs
 */

/**
 * @swagger
 * /api/SRequest/GetSimPlanCategoryList:
 *   get:
 *     summary: List active SIM plan categories for the authenticated user
 *     tags: [SIM Request]
 *     security:
 *       - bearerAuth: []
 *     responses:
 *       200:
 *         description: SIM plan categories fetched
 *       401:
 *         description: Unauthorized
 *       404:
 *         description: User not found
 *       500:
 *         description: Internal server error
 */
router.get("/GetSimPlanCategoryList", ctrl.GetSimPlanCategoryList);

/**
 * @swagger
 * /api/SRequest/GetSimPlanSubCategoryList/{category_id}:
 *   get:
 *     summary: List active SIM plan subcategories for a category ID
 *     tags: [SIM Request]
 *     security:
 *       - bearerAuth: []
 *     parameters:
 *       - in: path
 *         name: category_id
 *         required: true
 *         schema:
 *           type: integer
 *         example: 1
 *     responses:
 *       200:
 *         description: SIM plan subcategories fetched
 *       401:
 *         description: Unauthorized
 *       404:
 *         description: User not found
 *       500:
 *         description: Internal server error
 */
router.get("/GetSimPlanSubCategoryList/:category_id", ctrl.GetSimPlanSubCategoryList);

/**
 * @swagger
 * /api/SRequest/GetUserPlanRateList/{category_id}/{sub_category_id}/{device_type_id}/{sim_type_id}/{backend_id}/{sim_profile_id}/{owner_id}:
 *   get:
 *     summary: Fetch configured customer SIM plan rates with GST breakdown
 *     tags: [SIM Request]
 *     security:
 *       - bearerAuth: []
 *     parameters:
 *       - in: path
 *         name: category_id
 *         required: true
 *         schema:
 *           type: integer
 *       - in: path
 *         name: sub_category_id
 *         required: true
 *         schema:
 *           type: integer
 *       - in: path
 *         name: device_type_id
 *         required: true
 *         schema:
 *           type: integer
 *       - in: path
 *         name: sim_type_id
 *         required: true
 *         schema:
 *           type: integer
 *       - in: path
 *         name: backend_id
 *         required: true
 *         schema:
 *           type: integer
 *       - in: path
 *         name: sim_profile_id
 *         required: true
 *         schema:
 *           type: integer
 *       - in: path
 *         name: owner_id
 *         required: true
 *         schema:
 *           type: string
 *           format: uuid
 *     responses:
 *       200:
 *         description: User plan rate fetched
 *       401:
 *         description: Unauthorized
 *       404:
 *         description: Required master or user record not found
 *       500:
 *         description: Internal server error
 */
router.get("/GetUserPlanRateList/:category_id/:sub_category_id/:device_type_id/:sim_type_id/:backend_id/:sim_profile_id/:owner_id", ctrl.GetUserPlanRateList);

/**
 * @swagger
 * /api/SRequest/GenerateSimRequest:
 *   post:
 *     summary: Submit a SIM activation or renewal request directly to Taisys API
 *     tags: [SIM Request]
 *     security:
 *       - bearerAuth: []
 *     requestBody:
 *       required: true
 *       content:
 *         application/json:
 *           schema:
 *             type: object
 *             required: [action, Iccid]
 *             properties:
 *               action:
 *                 type: string
 *                 example: "OP"
 *               Iccid:
 *                 type: string
 *                 example: "89910009012345678901"
 *               fk_user_id:
 *                 type: string
 *                 format: uuid
 *               request_amount:
 *                 type: number
 *                 example: 100
 *               request_rate:
 *                 type: number
 *                 example: 100
 *               plan_cat_id:
 *                 type: integer
 *               plan_sub_cat_id:
 *                 type: integer
 *               months:
 *                 type: integer
 *                 example: 12
 *               PlanName:
 *                 type: string
 *               Profile:
 *                 type: string
 *               device_IMEI:
 *                 type: string
 *               device_ESN:
 *                 type: string
 *               Device_make:
 *                 type: string
 *               Device_model:
 *                 type: string
 *               custodianName:
 *                 type: string
 *               custodianMobNumber:
 *                 type: string
 *               Address:
 *                 type: string
 *               City:
 *                 type: string
 *               PinCode:
 *                 type: string
 *     responses:
 *       200:
 *         description: SIM activation request submitted
 *       400:
 *         description: Missing fields, insufficient wallet balance, missing whitelist, or Taisys error
 *       401:
 *         description: Unauthorized
 *       404:
 *         description: User or SIM not found
 *       500:
 *         description: Internal server error
 */
router.post("/GenerateSimRequest", ctrl.GenerateSimRequest);

/**
 * @swagger
 * /api/SRequest/GenerateSimRequestLocal:
 *   post:
 *     summary: Queue a local SIM activation or renewal request with wallet debit
 *     tags: [SIM Request]
 *     security:
 *       - bearerAuth: []
 *     requestBody:
 *       required: true
 *       content:
 *         application/json:
 *           schema:
 *             type: object
 *             required: [action, Iccid, plan_cat_id, plan_sub_cat_id]
 *             properties:
 *               action:
 *                 type: string
 *                 example: "OP"
 *               Iccid:
 *                 type: string
 *                 example: "89910009012345678901"
 *               plan_cat_id:
 *                 type: integer
 *                 example: 1
 *               plan_sub_cat_id:
 *                 type: integer
 *                 example: 1
 *               fk_user_id:
 *                 type: string
 *                 format: uuid
 *               fk_posted_Id:
 *                 type: string
 *                 format: uuid
 *               fk_device_category_id:
 *                 type: integer
 *               fk_integrator_code:
 *                 type: integer
 *               fk_backend_id:
 *                 type: integer
 *               fk_sim_profile_id:
 *                 type: integer
 *               months:
 *                 type: integer
 *                 example: 12
 *               Device_make:
 *                 type: string
 *               Device_model:
 *                 type: string
 *     responses:
 *       201:
 *         description: Local SIM request queued
 *       400:
 *         description: Invalid plan/whitelist/profile, active pending request, or insufficient wallet balance
 *       401:
 *         description: Unauthorized
 *       403:
 *         description: User lacks access to service or SIM profile
 *       404:
 *         description: Device or SIM not found
 *       500:
 *         description: Internal server error
 */
router.post("/GenerateSimRequestLocal", ctrl.GenerateSimRequestLocal);

/**
 * @swagger
 * /api/SRequest/GetTaisysSimStatusAsync:
 *   get:
 *     summary: Fetch and sync Taisys SIM request status using query parameter req_id
 *     tags: [SIM Request]
 *     security:
 *       - bearerAuth: []
 *     parameters:
 *       - in: query
 *         name: req_id
 *         required: false
 *         schema:
 *           type: string
 *     responses:
 *       200:
 *         description: Taisys SIM status fetched
 *       401:
 *         description: Unauthorized
 *       500:
 *         description: Internal server error
 */
router.get("/GetTaisysSimStatusAsync", ctrl.GetTaisysSimStatusAsync);

/**
 * @swagger
 * /api/SRequest/GetTaisysSimStatusAsync/{req_id}:
 *   get:
 *     summary: Fetch and sync Taisys SIM request status by path parameter req_id
 *     tags: [SIM Request]
 *     security:
 *       - bearerAuth: []
 *     parameters:
 *       - in: path
 *         name: req_id
 *         required: true
 *         schema:
 *           type: string
 *     responses:
 *       200:
 *         description: Taisys SIM status fetched
 *       401:
 *         description: Unauthorized
 *       500:
 *         description: Internal server error
 */
router.get("/GetTaisysSimStatusAsync/:req_id", ctrl.GetTaisysSimStatusAsync);

/**
 * @swagger
 * /api/SRequest/UpdateSimDetailsAsync/{deviceIccid}:
 *   get:
 *     summary: Sync a single SIM's details from Taisys by ICCID
 *     tags: [SIM Request]
 *     security:
 *       - bearerAuth: []
 *     parameters:
 *       - in: path
 *         name: deviceIccid
 *         required: true
 *         schema:
 *           type: string
 *         example: "89910009012345678901"
 *     responses:
 *       200:
 *         description: SIM details updated
 *       401:
 *         description: Unauthorized
 *       500:
 *         description: Internal server error
 */
router.get("/UpdateSimDetailsAsync/:deviceIccid", ctrl.UpdateSimDetailsAsync);

/**
 * @swagger
 * /api/SRequest/GetTaisysSimStatusAsyncByScheduler:
 *   get:
 *     summary: Run batch status sync for pending Taisys SIM requests
 *     tags: [SIM Request]
 *     security:
 *       - bearerAuth: []
 *     responses:
 *       200:
 *         description: Scheduler executed
 *       401:
 *         description: Unauthorized
 *       500:
 *         description: Internal server error
 */
router.get("/GetTaisysSimStatusAsyncByScheduler", ctrl.GetTaisysSimStatusAsyncByScheduler);

/**
 * @swagger
 * /api/SRequest/GetTaisysSimStatusAsyncBySchedulerByNewDevice:
 *   get:
 *     summary: Run batch SIM detail sync for newly uploaded Taisys devices
 *     tags: [SIM Request]
 *     security:
 *       - bearerAuth: []
 *     responses:
 *       200:
 *         description: New device scheduler executed
 *       401:
 *         description: Unauthorized
 *       500:
 *         description: Internal server error
 */
router.get("/GetTaisysSimStatusAsyncBySchedulerByNewDevice", ctrl.GetTaisysSimStatusAsyncBySchedulerByNewDevice);

/**
 * @swagger
 * /api/SRequest/RejectTaisysSimRequest/{req_id}:
 *   get:
 *     summary: Reject a pending Taisys SIM request and refund the debited wallet amount
 *     tags: [SIM Request]
 *     security:
 *       - bearerAuth: []
 *     parameters:
 *       - in: path
 *         name: req_id
 *         required: true
 *         schema:
 *           type: string
 *         description: Request number (request_no)
 *     responses:
 *       200:
 *         description: SIM request rejected and wallet refunded
 *       400:
 *         description: Only PENDING requests can be rejected
 *       401:
 *         description: Unauthorized
 *       404:
 *         description: Request not found
 *       500:
 *         description: Internal server error
 */
router.get("/RejectTaisysSimRequest/:req_id", ctrl.RejectTaisysSimRequest);

/**
 * @swagger
 * /api/SRequest/GetRequestNotificationTab:
 *   get:
 *     summary: Fetch today's SIM request status counts for the current user
 *     tags: [SIM Request]
 *     security:
 *       - bearerAuth: []
 *     responses:
 *       200:
 *         description: Notifications fetched
 *       401:
 *         description: Unauthorized
 *       500:
 *         description: Internal server error
 */
router.get("/GetRequestNotificationTab", ctrl.GetRequestNotificationTab);

/**
 * @swagger
 * /api/SRequest/UpdateSimDetailsAsyncBulk:
 *   post:
 *     summary: Sync SIM details one by one for an array of ICCIDs
 *     tags: [SIM Request]
 *     security:
 *       - bearerAuth: []
 *     requestBody:
 *       required: true
 *       content:
 *         application/json:
 *           schema:
 *             type: object
 *             properties:
 *               iccids:
 *                 type: array
 *                 items:
 *                   type: string
 *                 example: ["89910009012345678901"]
 *     responses:
 *       200:
 *         description: Bulk SIM details processed
 *       401:
 *         description: Unauthorized
 *       500:
 *         description: Internal server error
 */
router.post("/UpdateSimDetailsAsyncBulk", ctrl.UpdateSimDetailsAsyncBulk);

/**
 * @swagger
 * /api/SRequest/UpdateBulkSimDetailsAsync:
 *   post:
 *     summary: Batch sync SIM details via Taisys bulk device details endpoint
 *     tags: [SIM Request]
 *     security:
 *       - bearerAuth: []
 *     requestBody:
 *       required: true
 *       content:
 *         application/json:
 *           schema:
 *             type: object
 *             properties:
 *               DeviceIccidList:
 *                 type: array
 *                 items:
 *                   type: string
 *                 example: ["89910009012345678901"]
 *     responses:
 *       200:
 *         description: Bulk SIM details updated
 *       401:
 *         description: Unauthorized
 *       500:
 *         description: Internal server error
 */
router.post("/UpdateBulkSimDetailsAsync", ctrl.UpdateBulkSimDetailsAsync);

export default router;
