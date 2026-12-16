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

export default router;
