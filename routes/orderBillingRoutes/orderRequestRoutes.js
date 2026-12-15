import { Router } from "express";
import { portalAuth } from "../../middleware/portalAuth.js";
import * as ctrl from "../../controller/orderBillingController/orderRequestController.js";

const router = Router();
router.use(...portalAuth);

/**
 * @swagger
 * tags:
 *   name: Order Requests
 *   description: Device order request, invoice, tax calculation, and status management APIs
 */

/**
 * @swagger
 * /api/Request/GenerateRequest:
 *   post:
 *     summary: Create a device order request (v1)
 *     tags: [Order Requests]
 *     security:
 *       - bearerAuth: []
 *     requestBody:
 *       required: true
 *       content:
 *         application/json:
 *           schema:
 *             type: object
 *             properties:
 *               created_by:
 *                 type: string
 *                 format: uuid
 *               fk_category_id:
 *                 type: integer
 *               fk_subcategory_id:
 *                 type: integer
 *               fk_plan_id:
 *                 type: integer
 *               request_qty:
 *                 type: integer
 *               Remarks:
 *                 type: string
 *               fk_state_id:
 *                 type: integer
 *               parent_id:
 *                 type: string
 *                 format: uuid
 *               fk_shiping_id:
 *                 type: integer
 *               fk_payment_mode_id:
 *                 type: integer
 *               item_rate:
 *                 type: number
 *               amount:
 *                 type: number
 *               cgst:
 *                 type: number
 *               sgst:
 *                 type: number
 *               igst:
 *                 type: number
 *               tax:
 *                 type: number
 *               net_amount:
 *                 type: number
 *               rounding:
 *                 type: number
 *               bill_amount:
 *                 type: number
 *               paymentInfo:
 *                 type: object
 *                 properties:
 *                   request_status:
 *                     type: string
 *                   provider_order_id:
 *                     type: string
 *                   payment_id:
 *                     type: string
 *                   signature_id:
 *                     type: string
 *                   remarks:
 *                     type: string
 *                   bank_name:
 *                     type: string
 *                   refrence_no:
 *                     type: string
 *                   image_byte:
 *                     type: string
 *                     description: Base64-encoded receipt image (for payment mode 2)
 *     responses:
 *       201:
 *         description: Order request created successfully
 *       401:
 *         description: Unauthorized
 *       404:
 *         description: Active user not found
 *       500:
 *         description: Internal server error
 */
router.post("/GenerateRequest", ctrl.GenerateRequest);

/**
 * @swagger
 * /api/Request/GenerateRequestv3:
 *   post:
 *     summary: Create a device order request (v3)
 *     tags: [Order Requests]
 *     security:
 *       - bearerAuth: []
 *     requestBody:
 *       required: true
 *       content:
 *         application/json:
 *           schema:
 *             type: object
 *             properties:
 *               created_by:
 *                 type: string
 *                 format: uuid
 *               fk_category_id:
 *                 type: integer
 *               fk_subcategory_id:
 *                 type: integer
 *               fk_plan_id:
 *                 type: integer
 *               request_qty:
 *                 type: integer
 *               Remarks:
 *                 type: string
 *               fk_state_id:
 *                 type: integer
 *               parent_id:
 *                 type: string
 *                 format: uuid
 *               fk_shiping_id:
 *                 type: integer
 *               fk_payment_mode_id:
 *                 type: integer
 *               item_rate:
 *                 type: number
 *               amount:
 *                 type: number
 *               cgst:
 *                 type: number
 *               sgst:
 *                 type: number
 *               igst:
 *                 type: number
 *               tax:
 *                 type: number
 *               net_amount:
 *                 type: number
 *               rounding:
 *                 type: number
 *               bill_amount:
 *                 type: number
 *     responses:
 *       201:
 *         description: Order request created successfully
 *       401:
 *         description: Unauthorized
 *       404:
 *         description: Active user not found
 *       500:
 *         description: Internal server error
 */
router.post("/GenerateRequestv3", ctrl.GenerateRequestv3);

/**
 * @swagger
 * /api/Request/GenerateRequestInvoiceV3:
 *   post:
 *     summary: Update invoice amounts for an order request (v3)
 *     tags: [Order Requests]
 *     security:
 *       - bearerAuth: []
 *     requestBody:
 *       required: true
 *       content:
 *         application/json:
 *           schema:
 *             type: object
 *             required: [pk_request_id]
 *             properties:
 *               pk_request_id:
 *                 type: integer
 *               item_rate:
 *                 type: number
 *               amount:
 *                 type: number
 *               cgst:
 *                 type: number
 *               sgst:
 *                 type: number
 *               igst:
 *                 type: number
 *               tax:
 *                 type: number
 *               net_amount:
 *                 type: number
 *               rounding:
 *                 type: number
 *               bill_amount:
 *                 type: number
 *     responses:
 *       200:
 *         description: "Order invoice updated (V3)"
 *       401:
 *         description: Unauthorized
 *       404:
 *         description: Order request not found
 *       500:
 *         description: Internal server error
 */
router.post("/GenerateRequestInvoiceV3", ctrl.GenerateRequestInvoiceV3);

/**
 * @swagger
 * /api/Request/GenerateRequestInvoicePaymentV3:
 *   post:
 *     summary: Record payment against an order request invoice (v3)
 *     tags: [Order Requests]
 *     security:
 *       - bearerAuth: []
 *     requestBody:
 *       required: true
 *       content:
 *         application/json:
 *           schema:
 *             type: object
 *             required: [pk_request_id]
 *             properties:
 *               pk_request_id:
 *                 type: integer
 *               fk_payment_mode_id:
 *                 type: integer
 *               amount:
 *                 type: number
 *               paymentInfo:
 *                 type: object
 *                 properties:
 *                   request_status:
 *                     type: string
 *                   provider_order_id:
 *                     type: string
 *                   payment_id:
 *                     type: string
 *                   signature_id:
 *                     type: string
 *                   remarks:
 *                     type: string
 *                   bank_name:
 *                     type: string
 *                   refrence_no:
 *                     type: string
 *                   image_byte:
 *                     type: string
 *     responses:
 *       201:
 *         description: "Order payment recorded (V3)"
 *       401:
 *         description: Unauthorized
 *       404:
 *         description: Order request not found
 *       500:
 *         description: Internal server error
 */
router.post("/GenerateRequestInvoicePaymentV3", ctrl.GenerateRequestInvoicePaymentV3);

/**
 * @swagger
 * /api/Request/GetRequestDashboard:
 *   post:
 *     summary: Get order request dashboard counts and list
 *     tags: [Order Requests]
 *     security:
 *       - bearerAuth: []
 *     requestBody:
 *       required: false
 *       content:
 *         application/json:
 *           schema:
 *             type: object
 *             properties:
 *               request_by:
 *                 type: string
 *                 format: uuid
 *               status_id:
 *                 type: integer
 *                 description: "Status filter (0 or 1=Pending, 2=Processing, 3=Dispatched, 4=Rejected)"
 *     responses:
 *       200:
 *         description: Request dashboard fetched
 *       401:
 *         description: Unauthorized
 *       500:
 *         description: Internal server error
 */
router.post("/GetRequestDashboard", ctrl.GetRequestDashboard);

/**
 * @swagger
 * /api/Request/GetRequestById:
 *   post:
 *     summary: Get order request details by ID
 *     tags: [Order Requests]
 *     security:
 *       - bearerAuth: []
 *     requestBody:
 *       required: true
 *       content:
 *         application/json:
 *           schema:
 *             type: object
 *             required: [pk_request_id]
 *             properties:
 *               pk_request_id:
 *                 type: integer
 *     responses:
 *       200:
 *         description: Request details fetched
 *       401:
 *         description: Unauthorized
 *       500:
 *         description: Internal server error
 */
router.post("/GetRequestById", ctrl.GetRequestById);

/**
 * @swagger
 * /api/Request/GetInterIntraStatusById:
 *   post:
 *     summary: Determine inter-state or intra-state GST status
 *     tags: [Order Requests]
 *     security:
 *       - bearerAuth: []
 *     requestBody:
 *       required: true
 *       content:
 *         application/json:
 *           schema:
 *             type: object
 *             required: [ShipingId]
 *             properties:
 *               created_by:
 *                 type: string
 *                 format: uuid
 *               ShipingId:
 *                 type: integer
 *               fk_gst_id:
 *                 type: integer
 *     responses:
 *       200:
 *         description: GST inter/intra status resolved
 *       401:
 *         description: Unauthorized
 *       404:
 *         description: Shipping address or GST not found
 *       500:
 *         description: Internal server error
 */
router.post("/GetInterIntraStatusById", ctrl.GetInterIntraStatusById);

/**
 * @swagger
 * /api/Request/GetTaxCalculation:
 *   post:
 *     summary: Calculate GST breakdown for an order
 *     tags: [Order Requests]
 *     security:
 *       - bearerAuth: []
 *     requestBody:
 *       required: true
 *       content:
 *         application/json:
 *           schema:
 *             type: object
 *             required: [ShippingId, fk_subcategory_id]
 *             properties:
 *               created_by:
 *                 type: string
 *                 format: uuid
 *               ShippingId:
 *                 type: integer
 *               fk_subcategory_id:
 *                 type: integer
 *     responses:
 *       200:
 *         description: Tax calculated
 *       401:
 *         description: Unauthorized
 *       404:
 *         description: User, shipping address, subcategory, or GST slab not found
 *       500:
 *         description: Internal server error
 */
router.post("/GetTaxCalculation", ctrl.GetTaxCalculation);

/**
 * @swagger
 * /api/Request/UpdateRazorPaymentAsync:
 *   post:
 *     summary: Fetch and verify a Razorpay payment status by payment ID
 *     tags: [Order Requests]
 *     security:
 *       - bearerAuth: []
 *     requestBody:
 *       required: true
 *       content:
 *         application/json:
 *           schema:
 *             type: object
 *             required: [payment_id]
 *             properties:
 *               payment_id:
 *                 type: string
 *     responses:
 *       200:
 *         description: Razorpay payment fetched
 *       400:
 *         description: payment_id is required or Razorpay request failed
 *       401:
 *         description: Unauthorized
 *       500:
 *         description: Internal server error
 */
router.post("/UpdateRazorPaymentAsync", ctrl.UpdateRazorPaymentAsync);

/**
 * @swagger
 * /api/Request/GetOrderRequestDetails:
 *   post:
 *     summary: Get issued device line-item details for an order request
 *     tags: [Order Requests]
 *     security:
 *       - bearerAuth: []
 *     requestBody:
 *       required: true
 *       content:
 *         application/json:
 *           schema:
 *             type: object
 *             required: [pk_request_id]
 *             properties:
 *               pk_request_id:
 *                 type: integer
 *               created_by:
 *                 type: string
 *                 format: uuid
 *     responses:
 *       200:
 *         description: Order request details fetched
 *       401:
 *         description: Unauthorized
 *       500:
 *         description: Internal server error
 */
router.post("/GetOrderRequestDetails", ctrl.GetOrderRequestDetails);

/**
 * @swagger
 * /api/Request/UpdateRequestOrderStatus:
 *   post:
 *     summary: Update fulfillment status of an order request
 *     tags: [Order Requests]
 *     security:
 *       - bearerAuth: []
 *     requestBody:
 *       required: true
 *       content:
 *         application/json:
 *           schema:
 *             type: object
 *             required: [pk_request_id, new_status_id]
 *             properties:
 *               pk_request_id:
 *                 type: integer
 *               new_status_id:
 *                 type: integer
 *               Remarks:
 *                 type: string
 *     responses:
 *       200:
 *         description: Order status updated
 *       401:
 *         description: Unauthorized
 *       404:
 *         description: Order request not found
 *       500:
 *         description: Internal server error
 */
router.post("/UpdateRequestOrderStatus", ctrl.UpdateRequestOrderStatus);

/**
 * @swagger
 * /api/Request/GetOrderPaymentDetails:
 *   post:
 *     summary: Get payment transactions associated with an order request
 *     tags: [Order Requests]
 *     security:
 *       - bearerAuth: []
 *     requestBody:
 *       required: true
 *       content:
 *         application/json:
 *           schema:
 *             type: object
 *             required: [pk_request_id]
 *             properties:
 *               pk_request_id:
 *                 type: integer
 *               created_by:
 *                 type: string
 *                 format: uuid
 *               isService:
 *                 type: integer
 *                 default: 0
 *     responses:
 *       200:
 *         description: Order payment details fetched
 *       401:
 *         description: Unauthorized
 *       500:
 *         description: Internal server error
 */
router.post("/GetOrderPaymentDetails", ctrl.GetOrderPaymentDetails);

/**
 * @swagger
 * /api/Request/UpdateRequestPaymentStatus:
 *   post:
 *     summary: Update payment verification status on an order request
 *     tags: [Order Requests]
 *     security:
 *       - bearerAuth: []
 *     requestBody:
 *       required: true
 *       content:
 *         application/json:
 *           schema:
 *             type: object
 *             required: [pk_request_id, new_status_id]
 *             properties:
 *               pk_request_id:
 *                 type: integer
 *               new_status_id:
 *                 type: integer
 *               Remarks:
 *                 type: string
 *     responses:
 *       200:
 *         description: Order payment status updated
 *       401:
 *         description: Unauthorized
 *       404:
 *         description: Order request not found
 *       500:
 *         description: Internal server error
 */
router.post("/UpdateRequestPaymentStatus", ctrl.UpdateRequestPaymentStatus);

export default router;
