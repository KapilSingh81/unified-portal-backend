import { Router } from "express";
import { portalAuth } from "../../middleware/portalAuth.js";
import * as ctrl from "../../controller/orderBillingController/deviceServiceRequestController.js";

const router = Router();
router.use(...portalAuth);

/**
 * @swagger
 * tags:
 *   name: Device Service Requests
 *   description: Device service, renewal, invoice, and payment verification APIs
 */

/**
 * @swagger
 * /api/DeviceRequest/GenerateRequest:
 *   post:
 *     summary: Create a device service or renewal request
 *     tags: [Device Service Requests]
 *     security:
 *       - bearerAuth: []
 *     requestBody:
 *       required: true
 *       content:
 *         application/json:
 *           schema:
 *             type: object
 *             required: [fk_service_id, device_Requests]
 *             properties:
 *               fk_service_id:
 *                 type: integer
 *               fk_client_id:
 *                 type: string
 *                 format: uuid
 *               Remarks:
 *                 type: string
 *               device_Requests:
 *                 type: array
 *                 items:
 *                   oneOf:
 *                     - type: integer
 *                     - type: object
 *                       properties:
 *                         fk_device_id:
 *                           type: integer
 *     responses:
 *       201:
 *         description: Device service request created
 *       400:
 *         description: fk_service_id and device_Requests are required
 *       401:
 *         description: Unauthorized
 *       404:
 *         description: Client user not found
 *       500:
 *         description: Internal server error
 */
router.post("/GenerateRequest", ctrl.GenerateServiceRequest);

/**
 * @swagger
 * /api/DeviceRequest/GetServiceDashboard:
 *   post:
 *     summary: Get device service request dashboard counts and list
 *     tags: [Device Service Requests]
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
 *                 default: 0
 *     responses:
 *       200:
 *         description: Service dashboard fetched
 *       401:
 *         description: Unauthorized
 *       500:
 *         description: Internal server error
 */
router.post("/GetServiceDashboard", ctrl.GetServiceDashboard);

/**
 * @swagger
 * /api/DeviceRequest/GenerateServiceInvoice:
 *   post:
 *     summary: Generate an invoice for a device service request
 *     tags: [Device Service Requests]
 *     security:
 *       - bearerAuth: []
 *     requestBody:
 *       required: true
 *       content:
 *         application/json:
 *           schema:
 *             type: object
 *             required: [pk_device_request_id]
 *             properties:
 *               pk_device_request_id:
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
 *               cgst_per:
 *                 type: number
 *               sgst_per:
 *                 type: number
 *               igst_per:
 *                 type: number
 *               invoice_remarks:
 *                 type: string
 *               isIntraGST:
 *                 type: integer
 *               tally_refrence_no:
 *                 type: string
 *     responses:
 *       200:
 *         description: Service invoice generated
 *       400:
 *         description: Payment already exists for this service request
 *       401:
 *         description: Unauthorized
 *       404:
 *         description: Service request not found
 *       500:
 *         description: Internal server error
 */
router.post("/GenerateServiceInvoice", ctrl.GenerateServiceInvoice);

/**
 * @swagger
 * /api/DeviceRequest/GeneratePayment:
 *   post:
 *     summary: Record a payment for a device service request
 *     tags: [Device Service Requests]
 *     security:
 *       - bearerAuth: []
 *     requestBody:
 *       required: true
 *       content:
 *         application/json:
 *           schema:
 *             type: object
 *             required: [pk_device_request_id]
 *             properties:
 *               pk_device_request_id:
 *                 type: integer
 *               fk_payment_mode_id:
 *                 type: integer
 *               payment_amount:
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
 *         description: Service payment recorded
 *       401:
 *         description: Unauthorized
 *       404:
 *         description: Service request not found
 *       500:
 *         description: Internal server error
 */
router.post("/GeneratePayment", ctrl.GenerateServicePayment);

/**
 * @swagger
 * /api/DeviceRequest/VerifyPaymentbyAccount:
 *   post:
 *     summary: Verify a service payment by accounts team
 *     tags: [Device Service Requests]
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
 *         description: Service payment verified
 *       401:
 *         description: Unauthorized
 *       404:
 *         description: Service request not found
 *       500:
 *         description: Internal server error
 */
router.post("/VerifyPaymentbyAccount", ctrl.VerifyPaymentByAccount);

/**
 * @swagger
 * /api/DeviceRequest/UpdateServiceStatus:
 *   post:
 *     summary: Update status of a device service request
 *     tags: [Device Service Requests]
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
 *         description: Service request status updated
 *       401:
 *         description: Unauthorized
 *       404:
 *         description: Service request not found
 *       500:
 *         description: Internal server error
 */
router.post("/UpdateServiceStatus", ctrl.UpdateServiceStatus);

/**
 * @swagger
 * /api/DeviceRequest/GetOrderPaymentDetails:
 *   post:
 *     summary: List payment records for a device service request
 *     tags: [Device Service Requests]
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
 *         description: Service order payment details fetched
 *       401:
 *         description: Unauthorized
 *       500:
 *         description: Internal server error
 */
router.post("/GetOrderPaymentDetails", ctrl.GetServiceOrderPaymentDetails);

export default router;
