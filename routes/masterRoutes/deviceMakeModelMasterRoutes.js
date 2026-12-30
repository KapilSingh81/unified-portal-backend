import { requireMenuPermission } from "../../middleware/requireMenuPermission.js";
import { Router } from "express";
import { portalAuth } from "../../middleware/portalAuth.js";
import * as ctrl from "../../controller/masterController/deviceMakeModelMasterController.js";

const router = Router();
router.use(...portalAuth);

/**
 * @swagger
 * tags:
 *   name: Device Make Model Master
 *   description: Device make model master APIs
 */

/**
 * @swagger
 * /api/DeviceMakeModel/GetDeviceMakeModelMasterList:
 *   get:
 *     summary: Get paginated list of device make models
 *     tags: [Device Make Model Master]
 *     security:
 *       - bearerAuth: []
 *     parameters:
 *       - in: query
 *         name: deviceMakeId
 *         required: false
 *         schema:
 *           type: integer
 *       - in: query
 *         name: searchText
 *         required: false
 *         schema:
 *           type: string
 *       - in: query
 *         name: pageNumber
 *         required: false
 *         schema:
 *           type: integer
 *           default: 1
 *       - in: query
 *         name: pageSize
 *         required: false
 *         schema:
 *           type: integer
 *           default: 25
 *     responses:
 *       200:
 *         description: Device models fetched successfully
 *       401:
 *         description: Unauthorized
 */
router.get("/GetDeviceMakeModelMasterList", ctrl.GetDeviceMakeModelMasterList);

/**
 * @swagger
 * /api/DeviceMakeModel/AddDeviceMakeModelMaster:
 *   post:
 *     summary: Add a new device make model
 *     tags: [Device Make Model Master]
 *     security:
 *       - bearerAuth: []
 *     requestBody:
 *       required: true
 *       content:
 *         application/json:
 *           schema:
 *             type: object
 *             required: [device_model_name, fk_device_make_id]
 *             properties:
 *               device_model_name:
 *                 type: string
 *                 example: FMB920
 *               fk_device_make_id:
 *                 type: integer
 *                 example: 1
 *     responses:
 *       201:
 *         description: Device model added successfully
 *       400:
 *         description: device_model_name and fk_device_make_id are required
 *       409:
 *         description: Device model already exists
 */
router.post("/AddDeviceMakeModelMaster", ctrl.AddDeviceMakeModelMaster);

/**
 * @swagger
 * /api/DeviceMakeModel/UpdateDeviceMakeModelMaster:
 *   post:
 *     summary: Update an existing device make model
 *     tags: [Device Make Model Master]
 *     security:
 *       - bearerAuth: []
 *     requestBody:
 *       required: true
 *       content:
 *         application/json:
 *           schema:
 *             type: object
 *             required: [pk_device_model_id, device_model_name]
 *             properties:
 *               pk_device_model_id:
 *                 type: integer
 *                 example: 1
 *               device_model_name:
 *                 type: string
 *                 example: FMB920
 *               fk_device_make_id:
 *                 type: integer
 *                 description: New device make; left out keeps the current one
 *                 example: 1
 *     responses:
 *       200:
 *         description: Device model updated successfully
 *       400:
 *         description: Valid device make is required
 *       404:
 *         description: Device model not found
 */
router.post("/UpdateDeviceMakeModelMaster", requireMenuPermission(["/portal/inventory/device-models"], "can_edit"), ctrl.UpdateDeviceMakeModelMaster);

/**
 * @swagger
 * /api/DeviceMakeModel/DeleteDeviceMakeModelMaster:
 *   post:
 *     summary: Soft-delete a device make model
 *     tags: [Device Make Model Master]
 *     security:
 *       - bearerAuth: []
 *     requestBody:
 *       required: true
 *       content:
 *         application/json:
 *           schema:
 *             type: object
 *             required: [pk_device_model_id]
 *             properties:
 *               pk_device_model_id:
 *                 type: integer
 *                 example: 1
 *     responses:
 *       200:
 *         description: Device model deleted successfully
 *       404:
 *         description: Device model not found
 */
router.post("/DeleteDeviceMakeModelMaster", requireMenuPermission(["/portal/inventory/device-models"], "can_delete"), ctrl.DeleteDeviceMakeModelMaster);

export default router;
