import { Router } from "express";
import { portalAuth } from "../../middleware/portalAuth.js";
import * as ctrl from "../../controller/deviceController/customerDeviceController.js";

const router = Router();
router.use(...portalAuth);

/**
 * @swagger
 * tags:
 *   name: Customer Device
 *   description: Customer-scoped device detail lookup APIs
 */

/**
 * @swagger
 * /api/Customer/GetDeviceDetail/{imei}:
 *   get:
 *     summary: Fetch customer device detail by exact 15-digit IMEI (v1)
 *     tags: [Customer Device]
 *     security:
 *       - bearerAuth: []
 *     parameters:
 *       - in: path
 *         name: imei
 *         required: true
 *         schema:
 *           type: string
 *         example: "865432109876543"
 *     responses:
 *       200:
 *         description: Device details fetched
 *       400:
 *         description: IMEI must be 15 digits
 *       401:
 *         description: Unauthorized
 *       404:
 *         description: No device found
 *       500:
 *         description: Internal server error
 */
router.get("/GetDeviceDetail/:imei", ctrl.GetDeviceDetail);

/**
 * @swagger
 * /api/Customer/GetDeviceDetailV2/{imei}:
 *   get:
 *     summary: Fetch enriched customer device detail by IMEI or ICCID (v2)
 *     tags: [Customer Device]
 *     security:
 *       - bearerAuth: []
 *     parameters:
 *       - in: path
 *         name: imei
 *         required: true
 *         schema:
 *           type: string
 *         description: IMEI or ICCID substring
 *         example: "865432109876543"
 *     responses:
 *       200:
 *         description: Device details V2 fetched
 *       401:
 *         description: Unauthorized
 *       500:
 *         description: Internal server error
 */
router.get("/GetDeviceDetailV2/:imei", ctrl.GetDeviceDetailV2);

export default router;
