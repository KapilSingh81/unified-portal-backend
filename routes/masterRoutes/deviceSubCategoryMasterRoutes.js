import { Router } from "express";
import { requireMenuPermission } from "../../middleware/requireMenuPermission.js";
import { portalAuth } from "../../middleware/portalAuth.js";
import * as ctrl from "../../controller/masterController/deviceSubCategoryMasterController.js";

const router = Router();
router.use(...portalAuth);

/**
 * @swagger
 * tags:
 *   name: Device SubCategory Master
 *   description: Device subcategory master APIs
 */

/**
 * @swagger
 * /api/DeviceSubCategory/GetDeviceSubCategoryList:
 *   post:
 *     summary: Get device subcategories optionally filtered by category ID
 *     tags: [Device SubCategory Master]
 *     security:
 *       - bearerAuth: []
 *     requestBody:
 *       required: false
 *       content:
 *         application/json:
 *           schema:
 *             type: object
 *             properties:
 *               fk_device_category_id:
 *                 type: integer
 *                 example: 1
 *     responses:
 *       200:
 *         description: Device subcategories fetched successfully
 *       401:
 *         description: Unauthorized
 */
router.post("/GetDeviceSubCategoryList", ctrl.GetDeviceSubCategoryList);

/**
 * @swagger
 * /api/DeviceSubCategory/AddDeviceSubCategoryData:
 *   post:
 *     summary: Add a new device subcategory
 *     tags: [Device SubCategory Master]
 *     security:
 *       - bearerAuth: []
 *     requestBody:
 *       required: true
 *       content:
 *         application/json:
 *           schema:
 *             type: object
 *             required: [fk_device_category_id, device_subcategory_name, device_price]
 *             properties:
 *               fk_device_category_id:
 *                 type: integer
 *                 example: 1
 *               device_subcategory_name:
 *                 type: string
 *                 example: 4G AIS-140
 *               isState:
 *                 type: boolean
 *                 example: true
 *               isPlan:
 *                 type: boolean
 *                 example: true
 *               fk_gst_id:
 *                 type: integer
 *                 example: 1
 *               device_price:
 *                 type: number
 *                 example: 2500
 *     responses:
 *       201:
 *         description: Device subcategory added successfully
 *       400:
 *         description: Missing required fields or invalid device_price
 *       409:
 *         description: Device subcategory already exists or State is required for Plan
 */
router.post("/AddDeviceSubCategoryData", ctrl.AddDeviceSubCategoryData);

/**
 * @swagger
 * /api/DeviceSubCategory/UpdateDeviceSubCategoryData:
 *   post:
 *     summary: Update an existing device subcategory
 *     tags: [Device SubCategory Master]
 *     security:
 *       - bearerAuth: []
 *     requestBody:
 *       required: true
 *       content:
 *         application/json:
 *           schema:
 *             type: object
 *             required: [pk_device_subcategory_id, device_subcategory_name, device_price]
 *             properties:
 *               pk_device_subcategory_id:
 *                 type: integer
 *                 example: 1
 *               device_subcategory_name:
 *                 type: string
 *                 example: 4G AIS-140
 *               isPlan:
 *                 type: boolean
 *                 example: true
 *               isState:
 *                 type: boolean
 *                 example: true
 *               fk_gst_id:
 *                 type: integer
 *                 example: 1
 *               device_price:
 *                 type: number
 *                 example: 2500
 *     responses:
 *       200:
 *         description: Device subcategory updated successfully
 *       400:
 *         description: Missing required fields or invalid device_price
 *       404:
 *         description: Device subcategory not found
 *       409:
 *         description: Device subcategory already exists
 */
router.post("/UpdateDeviceSubCategoryData", requireMenuPermission(["/portal/inventory/products"], "can_edit", "Inventory Section"), ctrl.UpdateDeviceSubCategoryData);

router.post("/DeleteDeviceSubCategoryData",
  requireMenuPermission(["/portal/inventory/products"], "can_delete", "Inventory Section"),
  ctrl.DeleteDeviceSubCategoryData);

export default router;
