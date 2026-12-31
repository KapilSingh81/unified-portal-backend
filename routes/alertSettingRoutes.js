import express from "express";
import { GetAlertSettings, SaveAlertSettings } from "../controller/alertSettingController.js";
import Auth from "../middleware/auth.js";

const alertSettingRouter = express.Router();

/**
 * @swagger
 * /api/alert-settings:
 *   get:
 *     summary: Alerts of the logged-in customer with on / off, for all vehicles or one vehicle (web and mobile)
 *     tags: [Alert Settings]
 *     security:
 *       - bearerAuth: []
 *     parameters:
 *       - in: query
 *         name: device_id
 *         schema: { type: integer }
 *         description: device_id from the devices list of this response. Left out - all vehicles
 *     responses:
 *       200:
 *         description: devices, and alerts with id, name, enabled, mixed (on for some vehicles only) and available (false - no notification exists yet)
 *       403:
 *         description: The logged-in user is not a customer
 *       404:
 *         description: The device is not linked to this customer
 */
alertSettingRouter.get("/", Auth, GetAlertSettings);

/**
 * @swagger
 * /api/alert-settings/save:
 *   post:
 *     summary: Turn alert notifications on or off for one vehicle, or for all vehicles when device_id is left out
 *     tags: [Alert Settings]
 *     security:
 *       - bearerAuth: []
 *     requestBody:
 *       required: true
 *       content:
 *         application/json:
 *           schema:
 *             type: object
 *             required: [alerts]
 *             properties:
 *               device_id:
 *                 type: integer
 *                 description: Left out - every vehicle of the customer
 *               alerts:
 *                 type: array
 *                 description: Only the alerts to change
 *                 items:
 *                   type: object
 *                   required: [id, enabled]
 *                   properties:
 *                     id: { type: integer, example: 1 }
 *                     enabled: { type: boolean, example: false }
 *     responses:
 *       200:
 *         description: Saved; returns the same data as the list
 *       400:
 *         description: Invalid device_id or alerts
 *       403:
 *         description: The logged-in user is not a customer
 *       404:
 *         description: The device is not linked to this customer
 */
alertSettingRouter.post("/save", Auth, SaveAlertSettings);

export default alertSettingRouter;
