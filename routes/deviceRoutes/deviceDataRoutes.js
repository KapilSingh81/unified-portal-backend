import { Router } from "express";
import { portalAuth } from "../../middleware/portalAuth.js";
import * as ctrl from "../../controller/deviceController/deviceDataController.js";

const router = Router();
router.use(...portalAuth);

/**
 * @swagger
 * tags:
 *   name: Device Data
 *   description: Device telemetry, activation string generation, external SIM lookup, and search APIs
 */

/**
 * @swagger
 * /api/DeviceData/UpdateActivationData:
 *   post:
 *     summary: Generate and update device serial number and activation string by IMEI
 *     tags: [Device Data]
 *     security:
 *       - bearerAuth: []
 *     parameters:
 *       - in: query
 *         name: imei
 *         required: false
 *         schema:
 *           type: string
 *         description: 15-digit IMEI (can alternatively be sent in request body)
 *     requestBody:
 *       required: false
 *       content:
 *         application/json:
 *           schema:
 *             type: object
 *             properties:
 *               imei:
 *                 type: string
 *                 example: "865432109876543"
 *     responses:
 *       200:
 *         description: Activation data updated
 *       401:
 *         description: Unauthorized
 *       409:
 *         description: No IMEI Found or No Device Found
 *       500:
 *         description: Internal server error
 */
router.post("/UpdateActivationData", ctrl.UpdateActivationData);

/**
 * @swagger
 * /api/DeviceData/SimInformationV1:
 *   post:
 *     summary: Query and sync external SIM information via Taisys v1 API
 *     tags: [Device Data]
 *     security:
 *       - bearerAuth: []
 *     parameters:
 *       - in: query
 *         name: iccid
 *         required: false
 *         schema:
 *           type: string
 *         description: SIM ICCID (can alternatively be sent in request body)
 *     requestBody:
 *       required: false
 *       content:
 *         application/json:
 *           schema:
 *             type: object
 *             properties:
 *               iccid:
 *                 type: string
 *                 example: "89910009012345678901"
 *     responses:
 *       200:
 *         description: SIM information fetched
 *       400:
 *         description: No device details found from external API
 *       401:
 *         description: Unauthorized
 *       409:
 *         description: SIM not found
 *       500:
 *         description: Internal server error
 */
router.post("/SimInformationV1", ctrl.SimInformationV1);

/**
 * @swagger
 * /api/DeviceData/SimInformationV2:
 *   post:
 *     summary: Query and sync external SIM information via Paymelon/Taisys v2 API
 *     tags: [Device Data]
 *     security:
 *       - bearerAuth: []
 *     parameters:
 *       - in: query
 *         name: iccid
 *         required: false
 *         schema:
 *           type: string
 *         description: SIM ICCID (can alternatively be sent in request body)
 *     requestBody:
 *       required: false
 *       content:
 *         application/json:
 *           schema:
 *             type: object
 *             properties:
 *               iccid:
 *                 type: string
 *                 example: "89910009012345678901"
 *     responses:
 *       200:
 *         description: SIM information fetched
 *       400:
 *         description: No device details found from external API
 *       401:
 *         description: Unauthorized
 *       409:
 *         description: SIM not found
 *       500:
 *         description: Internal server error
 */
router.post("/SimInformationV2", ctrl.SimInformationV2);

/**
 * @swagger
 * /api/DeviceData/GetDeviceOrderDataList:
 *   post:
 *     summary: List device order master requests within a date range
 *     tags: [Device Data]
 *     security:
 *       - bearerAuth: []
 *     requestBody:
 *       required: true
 *       content:
 *         application/json:
 *           schema:
 *             type: object
 *             required: [FromDate, ToDate]
 *             properties:
 *               ParentId:
 *                 type: string
 *                 format: uuid
 *               ClientId:
 *                 type: string
 *                 format: uuid
 *               FromDate:
 *                 type: string
 *                 format: date
 *                 example: "2025-01-01"
 *               ToDate:
 *                 type: string
 *                 format: date
 *                 example: "2025-01-31"
 *     responses:
 *       200:
 *         description: Device order data list fetched
 *       401:
 *         description: Unauthorized
 *       500:
 *         description: Internal server error
 */
router.post("/GetDeviceOrderDataList", ctrl.GetDeviceOrderDataList);

/**
 * @swagger
 * /api/DeviceData/GetDeviceOrderSubDataList:
 *   post:
 *     summary: List device order line items for a request
 *     tags: [Device Data]
 *     security:
 *       - bearerAuth: []
 *     requestBody:
 *       required: true
 *       content:
 *         application/json:
 *           schema:
 *             type: object
 *             required: [FkRequestId]
 *             properties:
 *               FkRequestId:
 *                 type: integer
 *                 example: 42
 *               ClientId:
 *                 type: string
 *                 format: uuid
 *     responses:
 *       200:
 *         description: Device order sub data fetched
 *       401:
 *         description: Unauthorized
 *       500:
 *         description: Internal server error
 */
router.post("/GetDeviceOrderSubDataList", ctrl.GetDeviceOrderSubDataList);

/**
 * @swagger
 * /api/DeviceData/GetDeviceRawData:
 *   post:
 *     summary: Fetch today's raw telemetry packets for a device IMEI
 *     tags: [Device Data]
 *     security:
 *       - bearerAuth: []
 *     requestBody:
 *       required: true
 *       content:
 *         application/json:
 *           schema:
 *             type: object
 *             required: [imei_no]
 *             properties:
 *               imei_no:
 *                 type: string
 *                 example: "865432109876543"
 *     responses:
 *       200:
 *         description: Raw device data fetched
 *       400:
 *         description: imei_no is required
 *       401:
 *         description: Unauthorized
 *       500:
 *         description: Internal server error
 */
router.post("/GetDeviceRawData", ctrl.GetDeviceRawData);

/**
 * @swagger
 * /api/DeviceData/DeviceSearch:
 *   post:
 *     summary: Search device and activation details by IMEI, ICCID, MSISDN, or mobile number
 *     tags: [Device Data]
 *     security:
 *       - bearerAuth: []
 *     requestBody:
 *       required: true
 *       content:
 *         application/json:
 *           schema:
 *             type: object
 *             required: [search_string]
 *             properties:
 *               search_string:
 *                 type: string
 *                 example: "865432109876543"
 *     responses:
 *       200:
 *         description: Search completed
 *       400:
 *         description: search_string is required
 *       401:
 *         description: Unauthorized
 *       404:
 *         description: No matching device found
 *       500:
 *         description: Internal server error
 */
router.post("/DeviceSearch", ctrl.DeviceSearch);

export default router;
