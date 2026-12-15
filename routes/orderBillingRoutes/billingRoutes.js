import { Router } from "express";
import { portalAuth } from "../../middleware/portalAuth.js";
import * as ctrl from "../../controller/orderBillingController/billingController.js";

const router = Router();
router.use(...portalAuth);

/**
 * @swagger
 * tags:
 *   name: Billing
 *   description: Billing invoice generation and item issuance APIs
 */

/**
 * @swagger
 * /api/Billing/GenerateInvoice:
 *   post:
 *     summary: Generate a customer billing invoice
 *     tags: [Billing]
 *     security:
 *       - bearerAuth: []
 *     requestBody:
 *       required: true
 *       content:
 *         application/json:
 *           schema:
 *             type: object
 *             required: [customer_id, shipping_id, net_amount, ProductList]
 *             properties:
 *               customer_id:
 *                 type: string
 *                 format: uuid
 *               shipping_id:
 *                 type: integer
 *               invoice_date:
 *                 type: string
 *                 format: date-time
 *               gross_amount:
 *                 type: number
 *               total_discount:
 *                 type: number
 *               total_amount:
 *                 type: number
 *               cgst_amount:
 *                 type: number
 *               sgst_amount:
 *                 type: number
 *               igst_amount:
 *                 type: number
 *               total_tax_amount:
 *                 type: number
 *               net_amount:
 *                 type: number
 *               is_intra_state:
 *                 type: boolean
 *               SubInvoice:
 *                 type: object
 *                 properties:
 *                   product_id:
 *                     type: integer
 *                   quantity:
 *                     type: integer
 *                   unit_price:
 *                     type: number
 *                   net_amt:
 *                     type: number
 *                   discount_pct:
 *                     type: number
 *                   discount_amt:
 *                     type: number
 *                   taxable_value:
 *                     type: number
 *                   cgst_pct:
 *                     type: number
 *                   cgst_amt:
 *                     type: number
 *                   sgst_pct:
 *                     type: number
 *                   sgst_amt:
 *                     type: number
 *                   igst_pct:
 *                     type: number
 *                   igst_amt:
 *                     type: number
 *                   total_item_amt:
 *                     type: number
 *                   hsn_code:
 *                     type: string
 *                   fk_gst_id:
 *                     type: integer
 *               ProductList:
 *                 type: array
 *                 items:
 *                   type: object
 *                   required: [product_id]
 *                   properties:
 *                     product_id:
 *                       type: integer
 *                     customer_id:
 *                       type: string
 *                       format: uuid
 *     responses:
 *       201:
 *         description: Invoice created successfully
 *       400:
 *         description: Missing required fields (customer_id, shipping_id, net_amount, ProductList)
 *       401:
 *         description: Unauthorized
 *       500:
 *         description: Internal server error
 */
router.post("/GenerateInvoice", ctrl.GenerateInvoice);

/**
 * @swagger
 * /api/Billing/ItemIssue:
 *   post:
 *     summary: Record billed items issued against a request
 *     tags: [Billing]
 *     security:
 *       - bearerAuth: []
 *     requestBody:
 *       required: true
 *       content:
 *         application/json:
 *           schema:
 *             type: object
 *             required: [customer_id, request_id, ItemList]
 *             properties:
 *               customer_id:
 *                 type: string
 *                 format: uuid
 *               request_id:
 *                 type: integer
 *               ItemList:
 *                 type: array
 *                 items:
 *                   oneOf:
 *                     - type: integer
 *                     - type: object
 *                       properties:
 *                         device_id:
 *                           type: integer
 *                         product_id:
 *                           type: integer
 *     responses:
 *       201:
 *         description: Items issued successfully
 *       400:
 *         description: Missing required fields (customer_id, request_id, ItemList)
 *       401:
 *         description: Unauthorized
 *       500:
 *         description: Internal server error
 */
router.post("/ItemIssue", ctrl.ItemIssue);

export default router;
