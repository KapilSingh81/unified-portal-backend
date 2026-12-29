import express from "express";
import Auth from "../middleware/auth.js";
import {
    getHistoryPlayback,
    getLiveAlerts,
    getLiveVehicles,
    getLiveVehicleSummary,
} from "../controller/trackingController.js";
import { getLiveDataApi, streamLiveDataApi } from "../controller/liveDataController.js";

const trackingRoutes = express.Router();

/**
 * @swagger
 * tags:
 *   name: Tracking
 *   description: Live vehicle tracking, alerts, and history playback APIs
 */

/**
 * @swagger
 * /api/tracking/vehicles:
 *   get:
 *     summary: Get live tracking status and latest telemetry for accessible vehicles
 *     tags: [Tracking]
 *     security:
 *       - bearerAuth: []
 *     parameters:
 *       - in: query
 *         name: userId
 *         schema:
 *           type: string
 *           format: uuid
 *         description: Optional user ID to filter vehicles within permitted scope
 *       - in: query
 *         name: companyId
 *         schema:
 *           type: string
 *           format: uuid
 *         description: Optional company ID filter (Super Admin only)
 *     responses:
 *       200:
 *         description: Live vehicles list retrieved successfully
 *       401:
 *         description: Unauthorized
 *       403:
 *         description: Access denied
 */
trackingRoutes.get("/vehicles", Auth, getLiveVehicles);

/**
 * @swagger
 * /api/tracking/vehicle/{deviceId}/summary:
 *   get:
 *     summary: Get today's distance and duration summary for a specific vehicle
 *     tags: [Tracking]
 *     security:
 *       - bearerAuth: []
 *     parameters:
 *       - in: path
 *         name: deviceId
 *         required: true
 *         schema:
 *           type: integer
 *         example: 11
 *       - in: query
 *         name: userId
 *         schema:
 *           type: string
 *           format: uuid
 *         description: Optional user ID within permitted scope
 *     responses:
 *       200:
 *         description: Vehicle daily summary retrieved successfully
 *       400:
 *         description: Valid deviceId is required
 *       401:
 *         description: Unauthorized
 *       403:
 *         description: Access denied
 *       404:
 *         description: Device not found
 */
trackingRoutes.get("/vehicle/:deviceId/summary", Auth, getLiveVehicleSummary);

/**
 * @swagger
 * /api/tracking/alerts:
 *   get:
 *     summary: Get latest live alerts (SOS, Tamper, Overspeed) for accessible vehicles
 *     tags: [Tracking]
 *     security:
 *       - bearerAuth: []
 *     parameters:
 *       - in: query
 *         name: userId
 *         schema:
 *           type: string
 *           format: uuid
 *         description: Optional user ID within permitted scope
 *       - in: query
 *         name: companyId
 *         schema:
 *           type: string
 *           format: uuid
 *         description: Optional company ID filter (Super Admin only)
 *     responses:
 *       200:
 *         description: Live alerts retrieved successfully
 *       401:
 *         description: Unauthorized
 *       403:
 *         description: Access denied
 */
trackingRoutes.get("/alerts", Auth, getLiveAlerts);

/**
 * @swagger
 * /api/tracking/history:
 *   post:
 *     summary: Get vehicle history playback positions, trips, stoppages, idle events, and summary
 *     tags: [Tracking]
 *     security:
 *       - bearerAuth: []
 *     requestBody:
 *       required: true
 *       content:
 *         application/json:
 *           schema:
 *             type: object
 *             required: [deviceId]
 *             properties:
 *               deviceId:
 *                 type: integer
 *                 example: 11
 *               userId:
 *                 type: string
 *                 format: uuid
 *                 description: Optional target user ID within permitted scope
 *               fromDate:
 *                 type: string
 *                 description: Start date/time (YYYY-MM-DD or YYYY-MM-DD HH:mm:ss); alias FromTime also accepted
 *                 example: "2026-11-01 00:00:00"
 *               toDate:
 *                 type: string
 *                 description: End date/time (YYYY-MM-DD or YYYY-MM-DD HH:mm:ss); alias ToTime also accepted
 *                 example: "2026-11-01 23:59:59"
 *               FromTime:
 *                 type: string
 *                 description: Alternative to fromDate
 *               ToTime:
 *                 type: string
 *                 description: Alternative to toDate
 *     responses:
 *       200:
 *         description: History playback data retrieved successfully
 *       400:
 *         description: Validation error or invalid deviceId
 *       401:
 *         description: Unauthorized
 *       403:
 *         description: Access denied
 *       404:
 *         description: No device found
 */
trackingRoutes.post("/history", Auth, getHistoryPlayback);

/**
 * @swagger
 * /api/tracking/live:
 *   get:
 *     summary: Live tracking for the logged-in user, or a selected sub-user (refreshed by the backend every 5s)
 *     description: |
 *       Vehicles come from customer_device + tbl_last_eventdata + tbl_last_status_eventdata +
 *       customer_device_meta_data + customer_device_validity.
 *       - Without `userId`: the logged-in user's own vehicles (any role, admin included).
 *       - With `userId`: that sub-user's vehicles. The user must be below the logged-in user,
 *         otherwise 403.
 *     tags: [Tracking]
 *     security:
 *       - bearerAuth: []
 *     parameters:
 *       - in: query
 *         name: userId
 *         schema:
 *           type: string
 *           format: uuid
 *         description: selected sub-user (omit for the logged-in user)
 *     responses:
 *       200:
 *         description: "{ updated_at, interval_seconds, selected_user, vehicle_count, status_counts, vehicles }"
 *       401:
 *         description: Unauthorized
 *       403:
 *         description: Selected user is not under the logged-in user
 */
trackingRoutes.get("/live", Auth, getLiveDataApi);

/**
 * @swagger
 * /api/tracking/live/stream:
 *   get:
 *     summary: Live tracking stream (Server-Sent Events) - pushes the vehicle list after every backend refresh (5s)
 *     description: |
 *       Same data and same `userId` rule as GET /api/tracking/live. The connection stays open and sends
 *       `event: live` with the full list on connect and after every refresh, so the frontend needs no
 *       setInterval. Send the normal Authorization header (read it with fetch, not EventSource).
 *     tags: [Tracking]
 *     security:
 *       - bearerAuth: []
 *     parameters:
 *       - in: query
 *         name: userId
 *         schema:
 *           type: string
 *           format: uuid
 *         description: selected sub-user (omit for the logged-in user)
 *       - in: query
 *         name: changes
 *         schema:
 *           type: string
 *           enum: ["1"]
 *         description: |
 *           1 = every vehicle once (full true), then only changed ones with the fields the live screen shows:
 *           { full, updated_at, interval_seconds, vehicles, removed (device ids, apply first) }
 *     responses:
 *       200:
 *         description: "text/event-stream; each event data = { updated_at, interval_seconds, selected_user, vehicle_count, status_counts, vehicles }"
 *       401:
 *         description: Unauthorized
 *       403:
 *         description: Selected user is not under the logged-in user
 */
trackingRoutes.get("/live/stream", Auth, streamLiveDataApi);


export default trackingRoutes;
