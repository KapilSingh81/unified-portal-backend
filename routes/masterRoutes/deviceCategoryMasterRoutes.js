import { Router } from "express";
import { requireMenuPermission } from "../../middleware/requireMenuPermission.js";
import { portalAuth } from "../../middleware/portalAuth.js";
import * as ctrl from "../../controller/masterController/deviceCategoryMasterController.js";

const router = Router();
router.use(...portalAuth);

/**
 * @swagger
 * tags:
 *   name: Device Category Master
 *   description: Device category master APIs
 */

/**
 * @swagger
 * /api/DeviceCategory/GetDeviceCategoryList:
 *   get:
 *     summary: Get all active device categories
 *     tags: [Device Category Master]
 *     security:
 *       - bearerAuth: []
 *     parameters:
 *       - $ref: '#/components/parameters/pageNo'
 *       - $ref: '#/components/parameters/pageSize'
 *       - $ref: '#/components/parameters/searchText'
 *     responses:
 *       200:
 *         description: Device categories fetched successfully
 *       401:
 *         description: Unauthorized
 */
router.get("/GetDeviceCategoryList", ctrl.GetDeviceCategoryList);

/**
 * @swagger
 * /api/DeviceCategory/AddDeviceCategoryData:
 *   post:
 *     summary: Add a new device category
 *     tags: [Device Category Master]
 *     security:
 *       - bearerAuth: []
 *     requestBody:
 *       required: true
 *       content:
 *         application/json:
 *           schema:
 *             type: object
 *             required: [device_category_name]
 *             properties:
 *               device_category_name:
 *                 type: string
 *                 example: GPS Tracker
 *     responses:
 *       201:
 *         description: Device category added successfully
 *       400:
 *         description: device_category_name is required
 *       409:
 *         description: Device category already exists
 */
router.post("/AddDeviceCategoryData", ctrl.AddDeviceCategoryData);

/**
 * @swagger
 * /api/DeviceCategory/UpdateDeviceCategoryData:
 *   post:
 *     summary: Update an existing device category
 *     tags: [Device Category Master]
 *     security:
 *       - bearerAuth: []
 *     requestBody:
 *       required: true
 *       content:
 *         application/json:
 *           schema:
 *             type: object
 *             required: [pk_device_category_id, device_category_name]
 *             properties:
 *               pk_device_category_id:
 *                 type: integer
 *                 example: 1
 *               device_category_name:
 *                 type: string
 *                 example: GPS Tracker
 *     responses:
 *       200:
 *         description: Device category updated successfully
 *       400:
 *         description: pk_device_category_id and device_category_name are required
 *       404:
 *         description: Device category not found
 *       409:
 *         description: Device category already exists
 */
router.post("/UpdateDeviceCategoryData", requireMenuPermission(["/portal/inventory/product-types"], "can_edit"), ctrl.UpdateDeviceCategoryData);

router.post("/DeleteDeviceCategoryData",
  requireMenuPermission(["/portal/inventory/product-types"], "can_delete"),
  ctrl.DeleteDeviceCategoryData);

export default router;
