import { Router } from "express";
import { portalAuth } from "../../middleware/portalAuth.js";
import * as ctrl from "../../controller/masterController/complaintMasterController.js";

const router = Router();
router.use(...portalAuth);

/**
 * @swagger
 * tags:
 *   name: Complaint Master
 *   description: Device complaint category master APIs
 */

/**
 * @swagger
 * /api/Compliant/GetDeviceComplaintList:
 *   get:
 *     summary: Get all active device complaint categories
 *     tags: [Complaint Master]
 *     security:
 *       - bearerAuth: []
 *     responses:
 *       200:
 *         description: Complaints fetched successfully
 *       401:
 *         description: Unauthorized
 */
router.get("/GetDeviceComplaintList", ctrl.GetDeviceComplaintList);

/**
 * @swagger
 * /api/Compliant/AddDeviceComplaint:
 *   post:
 *     summary: Add a new device complaint category
 *     tags: [Complaint Master]
 *     security:
 *       - bearerAuth: []
 *     requestBody:
 *       required: true
 *       content:
 *         application/json:
 *           schema:
 *             type: object
 *             required: [complaint_name]
 *             properties:
 *               complaint_name:
 *                 type: string
 *                 example: Device Not Reporting
 *               complaint_description:
 *                 type: string
 *                 example: Device has stopped sending GPS packets
 *     responses:
 *       201:
 *         description: Complaint category created
 *       400:
 *         description: complaint_name is required
 *       409:
 *         description: Complaint already exists
 */
router.post("/AddDeviceComplaint", ctrl.AddDeviceComplaint);

/**
 * @swagger
 * /api/Compliant/UpdateDeviceComplaint:
 *   post:
 *     summary: Update an existing device complaint category
 *     tags: [Complaint Master]
 *     security:
 *       - bearerAuth: []
 *     requestBody:
 *       required: true
 *       content:
 *         application/json:
 *           schema:
 *             type: object
 *             required: [pk_complaint_id, complaint_name]
 *             properties:
 *               pk_complaint_id:
 *                 type: integer
 *                 example: 1
 *               complaint_name:
 *                 type: string
 *                 example: Device Not Reporting
 *               complaint_description:
 *                 type: string
 *     responses:
 *       200:
 *         description: Complaint category updated
 *       400:
 *         description: pk_complaint_id and complaint_name are required
 *       404:
 *         description: Complaint category not found
 *       409:
 *         description: Complaint already exists
 */
router.post("/UpdateDeviceComplaint", ctrl.UpdateDeviceComplaint);

/**
 * @swagger
 * /api/Compliant/DeleteDeviceComplaint:
 *   post:
 *     summary: Soft-delete a device complaint category
 *     tags: [Complaint Master]
 *     security:
 *       - bearerAuth: []
 *     requestBody:
 *       required: true
 *       content:
 *         application/json:
 *           schema:
 *             type: object
 *             required: [pk_complaint_id]
 *             properties:
 *               pk_complaint_id:
 *                 type: integer
 *                 example: 1
 *     responses:
 *       200:
 *         description: Complaint category deleted
 *       404:
 *         description: Complaint category not found
 */
router.post("/DeleteDeviceComplaint", ctrl.DeleteDeviceComplaint);

export default router;
