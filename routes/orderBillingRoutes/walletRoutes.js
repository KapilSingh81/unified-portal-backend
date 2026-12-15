import { Router } from "express";
import { checkMenuAccess, portalAuth } from "../../middleware/portalAuth.js";
import * as ctrl from "../../controller/orderBillingController/walletController.js";

const router = Router();
router.use(...portalAuth);

/**
 * @swagger
 * tags:
 *   name: Wallet
 *   description: User wallet, ledger, account transactions, and point approval APIs
 */

/**
 * @swagger
 * /api/Wallet/CreateUserWallet:
 *   post:
 *     summary: Initialize a wallet for the authenticated user
 *     tags: [Wallet]
 *     security:
 *       - bearerAuth: []
 *     responses:
 *       200:
 *         description: Wallet already exists
 *       201:
 *         description: Wallet created successfully
 *       401:
 *         description: Unauthorized
 *       500:
 *         description: Internal server error
 */
router.post("/CreateUserWallet", ctrl.CreateUserWallet);

/**
 * @swagger
 * /api/Wallet/AddMoneyWallet:
 *   post:
 *     summary: Credit funds to the authenticated user's wallet
 *     tags: [Wallet]
 *     security:
 *       - bearerAuth: []
 *     requestBody:
 *       required: true
 *       content:
 *         application/json:
 *           schema:
 *             type: object
 *             required: [credit_amount]
 *             properties:
 *               credit_amount:
 *                 type: number
 *                 minimum: 1
 *                 maximum: 100000
 *               description:
 *                 type: string
 *               infoDto:
 *                 type: object
 *                 properties:
 *                   GatewayName:
 *                     type: string
 *                   PaymentId:
 *                     type: string
 *                   OrderId:
 *                     type: string
 *                   Status:
 *                     type: string
 *                   Signature:
 *                     type: string
 *                   RawResponse:
 *                     type: string
 *     responses:
 *       201:
 *         description: Wallet credit recorded
 *       400:
 *         description: Invalid credit_amount or parent Razorpay configuration not found
 *       401:
 *         description: Unauthorized
 *       404:
 *         description: Active wallet not found
 *       500:
 *         description: Internal server error
 */
router.post("/AddMoneyWallet", ctrl.AddMoneyWallet);

/**
 * @swagger
 * /api/Wallet/UseMoneyWallet:
 *   post:
 *     summary: Debit funds from a user's wallet
 *     tags: [Wallet]
 *     security:
 *       - bearerAuth: []
 *     requestBody:
 *       required: true
 *       content:
 *         application/json:
 *           schema:
 *             type: object
 *             required: [credit_amount]
 *             properties:
 *               customer_id:
 *                 type: string
 *                 format: uuid
 *               user_id:
 *                 type: string
 *                 format: uuid
 *               credit_amount:
 *                 type: number
 *               description:
 *                 type: string
 *               infoDto:
 *                 type: object
 *                 properties:
 *                   GatewayName:
 *                     type: string
 *                   PaymentId:
 *                     type: string
 *                   OrderId:
 *                     type: string
 *                   Status:
 *                     type: string
 *                   Signature:
 *                     type: string
 *                   RawResponse:
 *                     type: string
 *     responses:
 *       200:
 *         description: Wallet debited successfully
 *       400:
 *         description: Insufficient wallet balance
 *       401:
 *         description: Unauthorized
 *       404:
 *         description: Active wallet not found
 *       500:
 *         description: Internal server error
 */
router.post("/UseMoneyWallet", ctrl.UseMoneyWallet);

/**
 * @swagger
 * /api/Wallet/GetUserWallet:
 *   get:
 *     summary: Get current user's wallet balance and Razorpay metadata
 *     tags: [Wallet]
 *     security:
 *       - bearerAuth: []
 *     responses:
 *       200:
 *         description: User wallet fetched
 *       401:
 *         description: Unauthorized
 *       500:
 *         description: Internal server error
 */
router.get("/GetUserWallet", ctrl.GetUserWallet);

/**
 * @swagger
 * /api/Wallet/GetUserWalletLedger:
 *   get:
 *     summary: Get full wallet transaction ledger for the authenticated user
 *     tags: [Wallet]
 *     security:
 *       - bearerAuth: []
 *     responses:
 *       200:
 *         description: Wallet ledger fetched
 *       401:
 *         description: Unauthorized
 *       404:
 *         description: Wallet not found
 *       500:
 *         description: Internal server error
 */
router.get("/GetUserWalletLedger", ctrl.GetUserWalletLedger);

/**
 * @swagger
 * /api/Wallet/GetCustomerTransactions:
 *   post:
 *     summary: List paginated and filtered customer wallet credit transactions
 *     tags: [Wallet]
 *     security:
 *       - bearerAuth: []
 *     requestBody:
 *       required: false
 *       content:
 *         application/json:
 *           schema:
 *             type: object
 *             properties:
 *               PageNumber:
 *                 type: integer
 *                 default: 1
 *               PageSize:
 *                 type: integer
 *                 default: 20
 *               CustomerId:
 *                 type: string
 *                 format: uuid
 *               filter_key:
 *                 type: string
 *               FromDate:
 *                 type: string
 *                 format: date
 *               ToDate:
 *                 type: string
 *                 format: date
 *               Search:
 *                 type: string
 *     responses:
 *       200:
 *         description: Wallet transactions fetched
 *       400:
 *         description: Invalid customer
 *       401:
 *         description: Unauthorized
 *       500:
 *         description: Internal server error
 */
router.post("/GetCustomerTransactions", ctrl.GetCustomerTransactions);

/**
 * @swagger
 * /api/Wallet/GetAccountCustomers:
 *   get:
 *     summary: List customers with wallet credit transactions under the current receiver
 *     tags: [Wallet]
 *     security:
 *       - bearerAuth: []
 *     responses:
 *       200:
 *         description: Account customers fetched
 *       401:
 *         description: Unauthorized
 *       403:
 *         description: Forbidden - Accounts menu permission required
 *       500:
 *         description: Internal server error
 */
router.get("/GetAccountCustomers", checkMenuAccess("Accounts"), ctrl.GetAccountCustomers);

/**
 * @swagger
 * /api/Wallet/ExportAccountTransactions:
 *   post:
 *     summary: Export filtered account wallet transactions to an Excel (.xlsx) file
 *     tags: [Wallet]
 *     security:
 *       - bearerAuth: []
 *     requestBody:
 *       required: false
 *       content:
 *         application/json:
 *           schema:
 *             type: object
 *             properties:
 *               CustomerId:
 *                 type: string
 *                 format: uuid
 *               filter_key:
 *                 type: string
 *               FromDate:
 *                 type: string
 *                 format: date
 *               ToDate:
 *                 type: string
 *                 format: date
 *               Search:
 *                 type: string
 *     responses:
 *       200:
 *         description: Excel workbook download (accounts.xlsx)
 *       400:
 *         description: Invalid customer
 *       401:
 *         description: Unauthorized
 *       403:
 *         description: Forbidden - Accounts menu permission required
 *       500:
 *         description: Internal server error
 */
router.post("/ExportAccountTransactions", checkMenuAccess("Accounts"), ctrl.ExportAccountTransactions);

/**
 * @swagger
 * /api/Wallet/AssignCustomerPoint:
 *   post:
 *     summary: Approve or reject a customer wallet credit request
 *     tags: [Wallet]
 *     security:
 *       - bearerAuth: []
 *     requestBody:
 *       required: true
 *       content:
 *         application/json:
 *           schema:
 *             type: object
 *             required: [transId, action_name]
 *             properties:
 *               transId:
 *                 type: string
 *                 format: uuid
 *               action_name:
 *                 type: string
 *                 enum: [APPROVED, REJECTED]
 *     responses:
 *       200:
 *         description: Wallet point request approved or rejected
 *       400:
 *         description: Invalid action_name, ineligible transaction, or insufficient balance
 *       401:
 *         description: Unauthorized
 *       404:
 *         description: Transaction or wallet not found
 *       500:
 *         description: Internal server error
 */
router.post("/AssignCustomerPoint", ctrl.AssignCustomerPoint);

export default router;
