import { Router } from "express";
import { portalAuth } from "../../middleware/portalAuth.js";
import * as ctrl from "../../controller/supportReportController/activationReportController.js";

const router = Router();

/**
 * @swagger
 * tags:
 *   name: Reports
 *   description: Collection, payment history, activation, and bulk IMEI lookup reports
 */

/**
 * @swagger
 * /api/Report/UserWiseCollection:
 *   post:
 *     summary: Get user-wise cash and online payment collection summary
 *     tags: [Reports]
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
 *               to_date:
 *                 type: string
 *                 format: date
 *     responses:
 *       200:
 *         description: User-wise collection fetched
 *       401:
 *         description: Unauthorized
 *       500:
 *         description: Internal server error
 */
router.post("/Report/UserWiseCollection", ...portalAuth, ctrl.UserWiseCollection);

/**
 * @swagger
 * /api/Report/PaymentHistoryDataViaRequestid:
 *   post:
 *     summary: Get payment modification history by reference number
 *     tags: [Reports]
 *     security:
 *       - bearerAuth: []
 *     requestBody:
 *       required: true
 *       content:
 *         application/json:
 *           schema:
 *             type: object
 *             required: [refrence_no]
 *             properties:
 *               refrence_no:
 *                 type: string
 *     responses:
 *       200:
 *         description: Payment history fetched
 *       401:
 *         description: Unauthorized
 *       500:
 *         description: Internal server error
 */
router.post("/Report/PaymentHistoryDataViaRequestid", ...portalAuth, ctrl.PaymentHistoryDataViaRequestId);

/**
 * @swagger
 * /api/Report/ActivationReport:
 *   post:
 *     summary: Get paginated device activation report (v1)
 *     tags: [Reports]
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
 *               page_no:
 *                 type: integer
 *                 default: 1
 *               page_size:
 *                 type: integer
 *                 default: 25
 *               from_date:
 *                 type: string
 *                 format: date
 *               to_date:
 *                 type: string
 *                 format: date
 *               customer_id:
 *                 type: string
 *                 format: uuid
 *               report_filter:
 *                 type: string
 *                 description: "ALL, APPROVED, PENDING, or REJECTED"
 *               search_text:
 *                 type: string
 *     responses:
 *       200:
 *         description: Activation report fetched
 *       401:
 *         description: Unauthorized
 *       500:
 *         description: Internal server error
 */
router.post("/Report/ActivationReport", ...portalAuth, ctrl.ActivationReport);

/**
 * @swagger
 * /api/Report/ActivationReportV2:
 *   post:
 *     summary: Get paginated device activation report (v2)
 *     tags: [Reports]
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
 *               page_no:
 *                 type: integer
 *                 default: 1
 *               page_size:
 *                 type: integer
 *                 default: 25
 *               from_date:
 *                 type: string
 *                 format: date
 *               to_date:
 *                 type: string
 *                 format: date
 *               customer_id:
 *                 type: string
 *                 format: uuid
 *               report_filter:
 *                 type: string
 *                 description: "ALL, APPROVED, PENDING, or REJECTED"
 *               search_text:
 *                 type: string
 *     responses:
 *       200:
 *         description: Activation report V2 fetched
 *       401:
 *         description: Unauthorized
 *       500:
 *         description: Internal server error
 */
router.post("/Report/ActivationReportV2", ...portalAuth, ctrl.ActivationReportV2);

/**
 * @swagger
 * /api/Report/ActivationNotificationReport:
 *   post:
 *     summary: Get activation or whitelist notification report
 *     tags: [Reports]
 *     security:
 *       - bearerAuth: []
 *     requestBody:
 *       required: true
 *       content:
 *         application/json:
 *           schema:
 *             type: object
 *             required: [report_type]
 *             properties:
 *               report_type:
 *                 type: string
 *                 enum: [A, W]
 *                 description: "A=Activation, W=Whitelist"
 *               user_id:
 *                 type: string
 *                 format: uuid
 *               report_filter:
 *                 type: string
 *     responses:
 *       200:
 *         description: Notification report fetched
 *       400:
 *         description: "Invalid Report Type !"
 *       401:
 *         description: Unauthorized
 *       500:
 *         description: Internal server error
 */
router.post("/Report/ActivationNotificationReport", ...portalAuth, ctrl.ActivationNotificationReport);

/**
 * @swagger
 * /api/Report/GetImeiDetails-InBulk:
 *   post:
 *     summary: Lookup device and upload details in bulk by 15-digit IMEIs
 *     tags: [Reports]
 *     security:
 *       - bearerAuth: []
 *     requestBody:
 *       required: true
 *       content:
 *         application/json:
 *           schema:
 *             type: object
 *             required: [imeis]
 *             properties:
 *               imeis:
 *                 type: array
 *                 items:
 *                   type: string
 *     responses:
 *       200:
 *         description: Bulk IMEI lookup successful
 *       400:
 *         description: imeis list is required or lookup completed with errors
 *       401:
 *         description: Unauthorized
 *       500:
 *         description: Internal server error
 */
router.post("/Report/GetImeiDetails-InBulk", ...portalAuth, ctrl.GetImeiDetailsInBulk);

/**
 * @swagger
 * /api/Report/GetDeviceDataReportByImeis:
 *   post:
 *     summary: Get device ID, UID, ICCID, serial number, and activation string by IMEI list
 *     tags: [Reports]
 *     security:
 *       - bearerAuth: []
 *     requestBody:
 *       required: true
 *       content:
 *         application/json:
 *           schema:
 *             oneOf:
 *               - type: array
 *                 items:
 *                   type: string
 *               - type: object
 *                 required: [imeis]
 *                 properties:
 *                   imeis:
 *                     type: array
 *                     items:
 *                       type: string
 *     responses:
 *       200:
 *         description: Device data report generated
 *       400:
 *         description: IMEIs list is required
 *       401:
 *         description: Unauthorized
 *       500:
 *         description: Internal server error
 */
router.post("/Report/GetDeviceDataReportByImeis", ...portalAuth, ctrl.GetDeviceDataReportByImeis);

export default router;
