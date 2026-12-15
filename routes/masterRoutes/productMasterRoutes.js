import { Router } from "express";
import { portalAuth } from "../../middleware/portalAuth.js";
import * as ctrl from "../../controller/masterController/productMasterController.js";

const router = Router();
router.use(...portalAuth);

/**
 * @swagger
 * tags:
 *   name: Product Master
 *   description: Product master and product certificate APIs
 */

/**
 * @swagger
 * /api/Product/GetProductList:
 *   get:
 *     summary: Get all active products
 *     tags: [Product Master]
 *     security:
 *       - bearerAuth: []
 *     responses:
 *       200:
 *         description: Products fetched successfully
 *       401:
 *         description: Unauthorized
 */
router.get("/GetProductList", ctrl.GetProductList);

/**
 * @swagger
 * /api/Product/AddProductData:
 *   post:
 *     summary: Add a new product
 *     tags: [Product Master]
 *     security:
 *       - bearerAuth: []
 *     requestBody:
 *       required: true
 *       content:
 *         application/json:
 *           schema:
 *             type: object
 *             required: [Product_Name]
 *             properties:
 *               Product_Name:
 *                 type: string
 *                 example: AIS-140 GPS Tracker
 *               Description:
 *                 type: string
 *                 example: Certified vehicle tracking unit
 *               CreatedBy:
 *                 type: string
 *     responses:
 *       201:
 *         description: Product added successfully
 *       400:
 *         description: Product_Name is required
 *       409:
 *         description: Product already exists
 */
router.post("/AddProductData", ctrl.AddProductData);

/**
 * @swagger
 * /api/Product/UpdateProductData:
 *   post:
 *     summary: Update an existing product
 *     tags: [Product Master]
 *     security:
 *       - bearerAuth: []
 *     requestBody:
 *       required: true
 *       content:
 *         application/json:
 *           schema:
 *             type: object
 *             required: [ProductId, Product_Name]
 *             properties:
 *               ProductId:
 *                 type: integer
 *                 example: 1
 *               Product_Name:
 *                 type: string
 *                 example: AIS-140 GPS Tracker
 *               Description:
 *                 type: string
 *               Deleted:
 *                 type: integer
 *                 example: 0
 *               UpdatedBy:
 *                 type: string
 *     responses:
 *       200:
 *         description: Product updated successfully
 *       400:
 *         description: ProductId and Product_Name are required
 *       404:
 *         description: Product not found
 *       409:
 *         description: Product already exists
 */
router.post("/UpdateProductData", ctrl.UpdateProductData);

/**
 * @swagger
 * /api/Product/UploadProductCertificate:
 *   post:
 *     summary: Upload or add a company product certificate
 *     tags: [Product Master]
 *     security:
 *       - bearerAuth: []
 *     requestBody:
 *       required: true
 *       content:
 *         application/json:
 *           schema:
 *             type: object
 *             required: [pk_product_id, pk_issueby_id]
 *             properties:
 *               user_id:
 *                 type: string
 *                 format: uuid
 *               pk_product_id:
 *                 type: integer
 *                 example: 1
 *               pk_issueby_id:
 *                 type: integer
 *                 example: 2
 *               from_date1:
 *                 type: string
 *                 format: date-time
 *               expiry_date1:
 *                 type: string
 *                 format: date-time
 *               from_date2:
 *                 type: string
 *                 format: date-time
 *               expiry_date2:
 *                 type: string
 *                 format: date-time
 *               certificate1_name:
 *                 type: string
 *                 description: Base64-encoded PDF certificate 1
 *               certificate2_name:
 *                 type: string
 *                 description: Base64-encoded PDF certificate 2
 *               certificate1_path:
 *                 type: string
 *               certificate2_path:
 *                 type: string
 *     responses:
 *       201:
 *         description: Product certificate uploaded
 *       400:
 *         description: Invalid input
 */
router.post("/UploadProductCertificate", ctrl.UploadProductCertificate);

/**
 * @swagger
 * /api/Product/ProductCertificateList:
 *   post:
 *     summary: List product certificates for a company or target user
 *     tags: [Product Master]
 *     security:
 *       - bearerAuth: []
 *     parameters:
 *       - in: query
 *         name: companyId
 *         required: false
 *         schema:
 *           type: string
 *           format: uuid
 *       - in: query
 *         name: userId
 *         required: false
 *         schema:
 *           type: string
 *           format: uuid
 *     requestBody:
 *       required: false
 *       content:
 *         application/json:
 *           schema:
 *             type: object
 *             properties:
 *               companyId:
 *                 type: string
 *                 format: uuid
 *               userId:
 *                 type: string
 *                 format: uuid
 *     responses:
 *       200:
 *         description: Product certificates fetched successfully
 *       401:
 *         description: Unauthorized
 */
router.post("/ProductCertificateList", ctrl.ProductCertificateList);

/**
 * @swagger
 * /api/Product/UpdateProductCertificate:
 *   post:
 *     summary: Update an existing company product certificate
 *     tags: [Product Master]
 *     security:
 *       - bearerAuth: []
 *     requestBody:
 *       required: true
 *       content:
 *         application/json:
 *           schema:
 *             type: object
 *             required: [product_cert_id]
 *             properties:
 *               product_cert_id:
 *                 type: integer
 *                 example: 1
 *               id:
 *                 type: integer
 *               pk_product_id:
 *                 type: integer
 *               pk_issueby_id:
 *                 type: integer
 *               from_date1:
 *                 type: string
 *                 format: date-time
 *               expiry_date1:
 *                 type: string
 *                 format: date-time
 *               from_date2:
 *                 type: string
 *                 format: date-time
 *               expiry_date2:
 *                 type: string
 *                 format: date-time
 *               certificate1_name:
 *                 type: string
 *                 description: Base64-encoded PDF certificate 1
 *               certificate2_name:
 *                 type: string
 *                 description: Base64-encoded PDF certificate 2
 *     responses:
 *       200:
 *         description: Product certificate updated
 *       404:
 *         description: Product certificate not found
 */
router.post("/UpdateProductCertificate", ctrl.UpdateProductCertificate);

export default router;
