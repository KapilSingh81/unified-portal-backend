import { Router } from "express";
import { portalAuth } from "../../middleware/portalAuth.js";
import * as ctrl from "../../controller/masterController/deviceMakeMasterController.js";

const router = Router();
router.use(...portalAuth);

/**
 * @swagger
 * tags:
 *   name: Device Make Master
 *   description: Device make / manufacturer master APIs
 */

/**
 * @swagger
 * /api/DeviceMakeMaster/getDeviceMakeMasterList:
 *   get:
 *     summary: Get paginated list of device makes
 *     tags: [Device Make Master]
 *     security:
 *       - bearerAuth: []
 *     parameters:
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
 *         description: Device makes fetched successfully
 *       401:
 *         description: Unauthorized
 */
router.get("/getDeviceMakeMasterList", ctrl.getDeviceMakeMasterList);

/**
 * @swagger
 * /api/DeviceMakeMaster/getDeviceMakeMasterById:
 *   get:
 *     summary: Get a single device make by ID
 *     tags: [Device Make Master]
 *     security:
 *       - bearerAuth: []
 *     parameters:
 *       - in: query
 *         name: deviceMakeId
 *         required: true
 *         schema:
 *           type: integer
 *         example: 1
 *     responses:
 *       200:
 *         description: Device make fetched successfully
 *       404:
 *         description: Device make not found
 */
router.get("/getDeviceMakeMasterById", ctrl.getDeviceMakeMasterById);

/**
 * @swagger
 * /api/DeviceMakeMaster/AddDeviceMakeMaster:
 *   post:
 *     summary: Add a new device make
 *     tags: [Device Make Master]
 *     security:
 *       - bearerAuth: []
 *     requestBody:
 *       required: true
 *       content:
 *         application/json:
 *           schema:
 *             type: object
 *             required: [device_make_name]
 *             properties:
 *               device_make_name:
 *                 type: string
 *                 example: Teltonika
 *     responses:
 *       201:
 *         description: Device make added successfully
 *       400:
 *         description: device_make_name is required
 *       409:
 *         description: Device make already exists
 */
router.post("/AddDeviceMakeMaster", ctrl.AddDeviceMakeMaster);

/**
 * @swagger
 * /api/DeviceMakeMaster/UpdateDeviceMakeMaster:
 *   post:
 *     summary: Update an existing device make
 *     tags: [Device Make Master]
 *     security:
 *       - bearerAuth: []
 *     requestBody:
 *       required: true
 *       content:
 *         application/json:
 *           schema:
 *             type: object
 *             required: [pk_device_make_id, device_make_name]
 *             properties:
 *               pk_device_make_id:
 *                 type: integer
 *                 example: 1
 *               device_make_name:
 *                 type: string
 *                 example: Teltonika
 *     responses:
 *       200:
 *         description: Device make updated successfully
 *       404:
 *         description: Device make not found
 */
router.post("/UpdateDeviceMakeMaster", ctrl.UpdateDeviceMakeMaster);

/**
 * @swagger
 * /api/DeviceMakeMaster/DeleteDeviceMakeMaster:
 *   post:
 *     summary: Soft-delete a device make
 *     tags: [Device Make Master]
 *     security:
 *       - bearerAuth: []
 *     requestBody:
 *       required: true
 *       content:
 *         application/json:
 *           schema:
 *             type: object
 *             required: [pk_device_make_id]
 *             properties:
 *               pk_device_make_id:
 *                 type: integer
 *                 example: 1
 *     responses:
 *       200:
 *         description: Device make deleted successfully
 *       400:
 *         description: Invalid pk_device_make_id
 *       404:
 *         description: Device make not found
 */
router.post("/DeleteDeviceMakeMaster", ctrl.DeleteDeviceMakeMaster);

export default router;
