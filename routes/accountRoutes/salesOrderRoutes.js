import { Router } from "express";
import { portalAuth } from "../../middleware/portalAuth.js";
import { excelUpload } from "../../utils/portalHelpers.js";
import ResponseService from "../../utils/httpService.js";
import { canSubscribe } from "../../utils/userType.js";
import * as ctrl from "../../controller/accountController/salesOrderController.js";

const router = Router();
// Dealers, resellers and customers buy and sell only through Device Orders (/Account)
router.use(...portalAuth, (req, res, next) => (req.actor.isAdmin || canSubscribe(req.actor.user.role)
  ? next() : ResponseService.forbidden(res, "Only the Manufacturer can use sales orders")));

/**
 * @swagger
 * tags:
 *   name: Sales Order
 *   description: Sales order generation, PO management, and bulk device upload APIs
 */

/**
 * @swagger
 * /api/SalesOrder/GenerateSales:
 *   post:
 *     summary: Generate a sales order allocation and transfer devices from source to target user
 *     tags: [Sales Order]
 *     security:
 *       - bearerAuth: []
 *     requestBody:
 *       required: true
 *       content:
 *         application/json:
 *           schema:
 *             type: object
 *             required: [to_user_id, quantity]
 *             properties:
 *               from_user_id:
 *                 type: string
 *                 format: uuid
 *                 description: Source user ID (defaults to current user)
 *               to_user_id:
 *                 type: string
 *                 format: uuid
 *                 description: Target user ID (alias fk_client_id)
 *               po_no:
 *                 type: string
 *               order_date:
 *                 type: string
 *                 format: date-time
 *               fk_product_id:
 *                 type: integer
 *               rate:
 *                 type: number
 *               quantity:
 *                 type: integer
 *                 minimum: 1
 *                 example: 10
 *               tax:
 *                 type: number
 *               invoice_no:
 *                 type: string
 *               remarks:
 *                 type: string
 *               fk_sales_manager_id:
 *                 type: integer
 *     responses:
 *       201:
 *         description: Sales order generated successfully
 *       400:
 *         description: Invalid quantity or missing to_user_id
 *       401:
 *         description: Unauthorized
 *       403:
 *         description: Users must belong to your company
 *       404:
 *         description: Source or target user not found
 *       500:
 *         description: Server error
 */
router.post("/GenerateSales", ctrl.GenerateSales);

/**
 * @swagger
 * /api/SalesOrder/GetGenerateSales:
 *   post:
 *     summary: Get generated sales orders for a company user
 *     tags: [Sales Order]
 *     security:
 *       - bearerAuth: []
 *     requestBody:
 *       required: false
 *       content:
 *         application/json:
 *           schema:
 *             type: object
 *             properties:
 *               userId:
 *                 type: string
 *                 format: uuid
 *                 description: Target user ID (alias UserId; defaults to current user)
 *     responses:
 *       200:
 *         description: Sales orders fetched successfully
 *       401:
 *         description: Unauthorized
 *       500:
 *         description: Server error
 */
router.post("/GetGenerateSales", ctrl.GetGenerateSales);

/**
 * @swagger
 * /api/SalesOrder/CheckDeviceBalance:
 *   post:
 *     summary: Check available device balance count for a company user
 *     tags: [Sales Order]
 *     security:
 *       - bearerAuth: []
 *     requestBody:
 *       required: false
 *       content:
 *         application/json:
 *           schema:
 *             type: object
 *             properties:
 *               userId:
 *                 type: string
 *                 format: uuid
 *                 description: Target user ID (alias UserId; defaults to current user)
 *     responses:
 *       200:
 *         description: Device balance fetched successfully
 *       401:
 *         description: Unauthorized
 *       500:
 *         description: Server error
 */
router.post("/CheckDeviceBalance", ctrl.CheckDeviceBalance);

/**
 * @swagger
 * /api/SalesOrder/CreateSalesOrder:
 *   post:
 *     summary: Create a portal sales order header/PO request
 *     tags: [Sales Order]
 *     security:
 *       - bearerAuth: []
 *     requestBody:
 *       required: true
 *       content:
 *         application/json:
 *           schema:
 *             type: object
 *             required: [fk_client_id, fk_product_id, quantity]
 *             properties:
 *               fk_parent_id:
 *                 type: string
 *                 format: uuid
 *                 description: Parent user ID (alias from_user_id; defaults to current user)
 *               fk_client_id:
 *                 type: string
 *                 format: uuid
 *                 description: Client user ID (alias to_user_id)
 *               fk_product_id:
 *                 type: integer
 *                 description: Device subcategory ID
 *                 example: 1
 *               quantity:
 *                 type: integer
 *                 minimum: 1
 *                 example: 25
 *               po_no:
 *                 type: string
 *               order_date:
 *                 type: string
 *                 format: date-time
 *               rate:
 *                 type: number
 *               tax:
 *                 type: number
 *               invoice_no:
 *                 type: string
 *               remarks:
 *                 type: string
 *               fk_sales_manager_id:
 *                 type: integer
 *     responses:
 *       201:
 *         description: Sales PO created successfully
 *       400:
 *         description: Quantity must be greater than 0
 *       401:
 *         description: Unauthorized
 *       403:
 *         description: Users must belong to your company
 *       404:
 *         description: Parent user, client user, or product subcategory not found
 *       500:
 *         description: Server error
 */
router.post("/CreateSalesOrder", ctrl.CreateSalesOrder);

/**
 * @swagger
 * /api/SalesOrder/SalesOrderList:
 *   post:
 *     summary: List portal sales orders
 *     tags: [Sales Order]
 *     security:
 *       - bearerAuth: []
 *     requestBody:
 *       required: false
 *       content:
 *         application/json:
 *           schema:
 *             type: object
 *             properties:
 *               parentId:
 *                 type: string
 *                 format: uuid
 *                 description: Optional parent (from_user_id) filter
 *               clientId:
 *                 type: string
 *                 format: uuid
 *                 description: Optional client (to_user_id) filter
 *     responses:
 *       200:
 *         description: Sales list fetched successfully
 *       401:
 *         description: Unauthorized
 *       500:
 *         description: Server error
 */
router.post("/SalesOrderList", ctrl.SalesOrderList);

/**
 * @swagger
 * /api/SalesOrder/SalesDeviceUpload:
 *   post:
 *     summary: Upload bulk devices from Excel/CSV for a sales order
 *     tags: [Sales Order]
 *     security:
 *       - bearerAuth: []
 *     parameters:
 *       - in: query
 *         name: uploadId
 *         required: false
 *         schema:
 *           type: integer
 *         description: Sales order header ID (pk_order_header_id); can also be sent in form field uploadId
 *     requestBody:
 *       required: true
 *       content:
 *         multipart/form-data:
 *           schema:
 *             type: object
 *             required: [file]
 *             properties:
 *               file:
 *                 type: string
 *                 format: binary
 *                 description: Excel/CSV file with UID, IMEI, ICCID columns
 *               uploadId:
 *                 type: integer
 *                 description: Sales order header ID (pk_order_header_id)
 *     responses:
 *       201:
 *         description: Devices uploaded successfully
 *       400:
 *         description: Excel file is required or contains no data rows
 *       401:
 *         description: Unauthorized
 *       404:
 *         description: PO header not found
 *       500:
 *         description: Server error
 */
router.post("/SalesDeviceUpload", excelUpload.single("file"), ctrl.SalesDeviceUpload);

/**
 * @swagger
 * /api/SalesOrder/SalesDeviceUploadValidate:
 *   post:
 *     summary: Validate bulk device Excel/CSV spreadsheet against a sales order
 *     tags: [Sales Order]
 *     security:
 *       - bearerAuth: []
 *     parameters:
 *       - in: query
 *         name: uploadId
 *         required: false
 *         schema:
 *           type: integer
 *         description: Sales order header ID (pk_order_header_id); can also be sent in form field uploadId
 *     requestBody:
 *       required: true
 *       content:
 *         multipart/form-data:
 *           schema:
 *             type: object
 *             required: [file]
 *             properties:
 *               file:
 *                 type: string
 *                 format: binary
 *                 description: Excel/CSV file with UID (13), IMEI (15), ICCID (19) columns
 *               uploadId:
 *                 type: integer
 *                 description: Sales order header ID (pk_order_header_id)
 *     responses:
 *       200:
 *         description: Validation completed
 *       400:
 *         description: Excel file is required
 *       401:
 *         description: Unauthorized
 *       404:
 *         description: PO header not found
 *       500:
 *         description: Server error
 */
router.post("/SalesDeviceUploadValidate", excelUpload.single("file"), ctrl.SalesDeviceUploadValidate);

/**
 * @swagger
 * /api/SalesOrder/SalesDeviceUploadList:
 *   post:
 *     summary: List uploaded devices for a sales upload batch
 *     tags: [Sales Order]
 *     security:
 *       - bearerAuth: []
 *     requestBody:
 *       required: true
 *       content:
 *         application/json:
 *           schema:
 *             type: object
 *             required: [po_request_id]
 *             properties:
 *               po_request_id:
 *                 type: integer
 *                 example: 1
 *     responses:
 *       200:
 *         description: Uploaded devices fetched successfully
 *       401:
 *         description: Unauthorized
 *       500:
 *         description: Server error
 */
router.post("/SalesDeviceUploadList", ctrl.SalesDeviceUploadList);

/**
 * @swagger
 * /api/SalesOrder/UpdateDocketNumber:
 *   post:
 *     summary: Update shipment docket number for a sales order
 *     tags: [Sales Order]
 *     security:
 *       - bearerAuth: []
 *     requestBody:
 *       required: true
 *       content:
 *         application/json:
 *           schema:
 *             type: object
 *             required: [po_request_id, docket_no]
 *             properties:
 *               po_request_id:
 *                 type: integer
 *                 example: 1
 *               docket_no:
 *                 type: string
 *                 example: DOCKET-12345
 *     responses:
 *       200:
 *         description: Docket number updated
 *       401:
 *         description: Unauthorized
 *       404:
 *         description: PO header not found
 *       500:
 *         description: Server error
 */
router.post("/UpdateDocketNumber", ctrl.UpdateDocketNumber);

/**
 * @swagger
 * /api/SalesOrder/UpdateSalesOrder:
 *   post:
 *     summary: Update a portal sales order
 *     tags: [Sales Order]
 *     security:
 *       - bearerAuth: []
 *     requestBody:
 *       required: true
 *       content:
 *         application/json:
 *           schema:
 *             type: object
 *             required: [pk_order_header_id]
 *             properties:
 *               pk_order_header_id:
 *                 type: integer
 *                 example: 1
 *               invoice_no:
 *                 type: string
 *               order_date:
 *                 type: string
 *                 format: date-time
 *               po_no:
 *                 type: string
 *               rate:
 *                 type: number
 *               tax:
 *                 type: number
 *               remarks:
 *                 type: string
 *     responses:
 *       200:
 *         description: Sales PO updated
 *       401:
 *         description: Unauthorized
 *       404:
 *         description: PO header not found
 *       500:
 *         description: Server error
 */
router.post("/UpdateSalesOrder", ctrl.UpdateSalesOrder);

/**
 * @swagger
 * /api/SalesOrder/DeleteSalesOrderById:
 *   post:
 *     summary: Soft-delete a portal sales order by ID
 *     tags: [Sales Order]
 *     security:
 *       - bearerAuth: []
 *     requestBody:
 *       required: true
 *       content:
 *         application/json:
 *           schema:
 *             type: object
 *             required: [po_request_id]
 *             properties:
 *               po_request_id:
 *                 type: integer
 *                 example: 1
 *     responses:
 *       200:
 *         description: Sales PO deleted
 *       400:
 *         description: Cannot delete details after issue or assign devices
 *       401:
 *         description: Unauthorized
 *       404:
 *         description: PO header not found
 *       500:
 *         description: Server error
 */
router.post("/DeleteSalesOrderById", ctrl.DeleteSalesOrderById);

export default router;
