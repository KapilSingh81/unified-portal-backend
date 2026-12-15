import { Router } from "express";
import { portalAuth } from "../../middleware/portalAuth.js";
import * as ctrl from "../../controller/orderBillingController/customerPaymentController.js";

const router = Router();

/**
 * @swagger
 * tags:
 *   name: Customer Payments
 *   description: Customer online payment initiation, callback updates, and receipt management APIs
 */

/**
 * @swagger
 * /api/CustomerPayment/CustomerMakePayment:
 *   post:
 *     summary: Initiate a customer payment transaction
 *     tags: [Customer Payments]
 *     security:
 *       - bearerAuth: []
 *     requestBody:
 *       required: true
 *       content:
 *         application/json:
 *           schema:
 *             type: object
 *             required: [amount]
 *             properties:
 *               amount:
 *                 type: number
 *                 exclusiveMinimum: 0
 *     responses:
 *       201:
 *         description: Customer payment initiated
 *       400:
 *         description: Invalid amount or parent Razorpay code not configured
 *       401:
 *         description: Unauthorized
 *       404:
 *         description: User not found
 *       500:
 *         description: Internal server error
 */
router.post("/CustomerPayment/CustomerMakePayment", ...portalAuth, ctrl.CustomerMakePayment);

/**
 * @swagger
 * /api/CustomerPayment/UpdatePaymentInfo:
 *   post:
 *     summary: Update customer payment gateway callback details
 *     tags: [Customer Payments]
 *     security:
 *       - bearerAuth: []
 *     requestBody:
 *       required: true
 *       content:
 *         application/json:
 *           schema:
 *             type: object
 *             required: [transactionId]
 *             properties:
 *               transactionId:
 *                 type: string
 *                 format: uuid
 *               payment_status:
 *                 type: string
 *               gateway_name:
 *                 type: string
 *               payment_id:
 *                 type: string
 *               order_id:
 *                 type: string
 *               gateway_status:
 *                 type: string
 *               signature:
 *                 type: string
 *               raw_response:
 *                 type: string
 *     responses:
 *       200:
 *         description: Customer payment updated
 *       400:
 *         description: Payment already finalized
 *       401:
 *         description: Unauthorized
 *       404:
 *         description: Payment transaction not found
 *       500:
 *         description: Internal server error
 */
router.post("/CustomerPayment/UpdatePaymentInfo", ...portalAuth, ctrl.UpdatePaymentInfo);

/**
 * @swagger
 * /api/Payment/GenerateReceipt:
 *   post:
 *     summary: Generate a manual or cash payment receipt
 *     tags: [Customer Payments]
 *     security:
 *       - bearerAuth: []
 *     requestBody:
 *       required: true
 *       content:
 *         application/json:
 *           schema:
 *             type: object
 *             properties:
 *               customer_id:
 *                 type: string
 *                 format: uuid
 *               user_id:
 *                 type: string
 *                 format: uuid
 *               mobile_no:
 *                 type: string
 *               category_id:
 *                 type: integer
 *               payment_mode_id:
 *                 type: integer
 *                 default: 1001
 *               payment_mode:
 *                 type: string
 *               payment_amount:
 *                 type: number
 *               request_status:
 *                 type: string
 *               refrence_no:
 *                 type: string
 *               customer_name:
 *                 type: string
 *               remarks:
 *                 type: string
 *               created_by:
 *                 type: string
 *                 format: uuid
 *     responses:
 *       201:
 *         description: Receipt generated
 *       401:
 *         description: Unauthorized
 *       500:
 *         description: Internal server error
 */
router.post("/Payment/GenerateReceipt", ...portalAuth, ctrl.GenerateReceipt);

/**
 * @swagger
 * /api/Payment/PaymentDataWithFilter:
 *   post:
 *     summary: List customer payments using date and attribute filters
 *     tags: [Customer Payments]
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
 *               payment_mode_id:
 *                 type: integer
 *               category_id:
 *                 type: integer
 *               mobile_no:
 *                 type: string
 *               created_by:
 *                 type: string
 *                 format: uuid
 *               refrence_no:
 *                 type: string
 *     responses:
 *       200:
 *         description: Payments fetched
 *       401:
 *         description: Unauthorized
 *       500:
 *         description: Internal server error
 */
router.post("/Payment/PaymentDataWithFilter", ...portalAuth, ctrl.PaymentDataWithFilter);

/**
 * @swagger
 * /api/Payment/UpdateReceipt:
 *   post:
 *     summary: Update an existing payment receipt and archive previous snapshot
 *     tags: [Customer Payments]
 *     security:
 *       - bearerAuth: []
 *     requestBody:
 *       required: true
 *       content:
 *         application/json:
 *           schema:
 *             type: object
 *             required: [request_id]
 *             properties:
 *               request_id:
 *                 type: integer
 *               payment_amount:
 *                 type: number
 *               remarks:
 *                 type: string
 *     responses:
 *       200:
 *         description: Receipt updated
 *       401:
 *         description: Unauthorized
 *       404:
 *         description: Receipt not found
 *       500:
 *         description: Internal server error
 */
router.post("/Payment/UpdateReceipt", ...portalAuth, ctrl.UpdateReceipt);

export default router;
