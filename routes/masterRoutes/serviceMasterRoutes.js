import { Router } from "express";
import { portalAuth } from "../../middleware/portalAuth.js";
import * as ctrl from "../../controller/masterController/serviceMasterController.js";

const router = Router();
router.use(...portalAuth);

/**
 * @swagger
 * tags:
 *   name: Service Master
 *   description: Device service master APIs
 */

/**
 * @swagger
 * /api/Service/GetDeviceServiceList:
 *   get:
 *     summary: Get all active device services
 *     tags: [Service Master]
 *     security:
 *       - bearerAuth: []
 *     responses:
 *       200:
 *         description: Device services fetched successfully
 *       401:
 *         description: Unauthorized
 */
router.get("/GetDeviceServiceList", ctrl.GetDeviceServiceList);

/**
 * @swagger
 * /api/Service/AddDeviceService:
 *   post:
 *     summary: Add a new device service
 *     tags: [Service Master]
 *     security:
 *       - bearerAuth: []
 *     requestBody:
 *       required: true
 *       content:
 *         application/json:
 *           schema:
 *             type: object
 *             required: [service_name]
 *             properties:
 *               service_name:
 *                 type: string
 *                 example: Installation
 *               service_description:
 *                 type: string
 *                 example: New GPS device installation service
 *               min_rate:
 *                 type: number
 *                 example: 200
 *               max_rate:
 *                 type: number
 *                 example: 1000
 *     responses:
 *       201:
 *         description: Service added successfully
 *       400:
 *         description: service_name is required
 *       409:
 *         description: Service already exists
 */
router.post("/AddDeviceService", ctrl.AddDeviceService);

/**
 * @swagger
 * /api/Service/UpdateDeviceService:
 *   post:
 *     summary: Update an existing device service
 *     tags: [Service Master]
 *     security:
 *       - bearerAuth: []
 *     requestBody:
 *       required: true
 *       content:
 *         application/json:
 *           schema:
 *             type: object
 *             required: [pk_service_id, service_name]
 *             properties:
 *               pk_service_id:
 *                 type: integer
 *                 example: 1
 *               service_name:
 *                 type: string
 *                 example: Installation
 *               service_description:
 *                 type: string
 *               min_rate:
 *                 type: number
 *                 example: 200
 *               max_rate:
 *                 type: number
 *                 example: 1000
 *     responses:
 *       200:
 *         description: Service updated successfully
 *       400:
 *         description: pk_service_id and service_name are required
 *       404:
 *         description: Service not found
 *       409:
 *         description: Service already exists
 */
router.post("/UpdateDeviceService", ctrl.UpdateDeviceService);

/**
 * @swagger
 * /api/Service/DeleteDeviceService:
 *   post:
 *     summary: Soft-delete a device service
 *     tags: [Service Master]
 *     security:
 *       - bearerAuth: []
 *     requestBody:
 *       required: true
 *       content:
 *         application/json:
 *           schema:
 *             type: object
 *             required: [pk_service_id]
 *             properties:
 *               pk_service_id:
 *                 type: integer
 *                 example: 1
 *     responses:
 *       200:
 *         description: Service deleted successfully
 *       404:
 *         description: Service not found
 */
router.post("/DeleteDeviceService", ctrl.DeleteDeviceService);

export default router;
