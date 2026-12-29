import express from "express";
import { SaveFcmToken, SendTest } from "../controller/notificationController.js";
import Auth from "../middleware/auth.js";

const notificationRouter = express.Router();

/**
 * @swagger
 * /api/notification/fcm-token:
 *   post:
 *     summary: Save or replace the FCM token of this login (call it when Firebase refreshes the token)
 *     tags: [Notification]
 *     security:
 *       - bearerAuth: []
 *     requestBody:
 *       required: true
 *       content:
 *         application/json:
 *           schema:
 *             type: object
 *             required: [fcm_token]
 *             properties:
 *               fcm_token:
 *                 type: string
 *     responses:
 *       200:
 *         description: Notification token saved
 *       400:
 *         description: Valid fcm_token is required, or this is a web login
 *       409:
 *         description: Already logged in on 5 phones
 *       401:
 *         description: Unauthorized or session expired
 */
notificationRouter.post("/fcm-token", Auth, SaveFcmToken);

/**
 * @swagger
 * /api/notification/test:
 *   post:
 *     summary: Send a test notification to the logged-in user's own phones
 *     tags: [Notification]
 *     security:
 *       - bearerAuth: []
 *     responses:
 *       200:
 *         description: Counts of sent and failed notifications with FCM error codes
 *       401:
 *         description: Unauthorized or session expired
 */
notificationRouter.post("/test", Auth, SendTest);

export default notificationRouter;
