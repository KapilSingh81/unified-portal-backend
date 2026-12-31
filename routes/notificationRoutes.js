import express from "express";
import { GetPromotions, SaveFcmToken, SendPromotion, SendTest } from "../controller/notificationController.js";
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

/**
 * @swagger
 * /api/notification/promotional:
 *   get:
 *     summary: Last 50 promotional messages of the logged-in Manufacturer, and how many customers get one now
 *     tags: [Notification]
 *     security:
 *       - bearerAuth: []
 *     responses:
 *       200:
 *         description: customers (all), recipients (Promotional Info turned on) and messages
 *       403:
 *         description: Not a Manufacturer
 *   post:
 *     summary: Send a promotional message to the phones of all customers who have Promotional Info turned on
 *     tags: [Notification]
 *     security:
 *       - bearerAuth: []
 *     requestBody:
 *       required: true
 *       content:
 *         application/json:
 *           schema:
 *             type: object
 *             required: [title, body]
 *             properties:
 *               title: { type: string, maxLength: 100 }
 *               body: { type: string, maxLength: 500 }
 *     responses:
 *       200:
 *         description: Being sent
 *       400:
 *         description: Title or message missing or too long
 *       403:
 *         description: Not a Manufacturer
 *       409:
 *         description: No customer has Promotional Info turned on
 *       503:
 *         description: The Firebase key is missing on the server
 */
notificationRouter.get("/promotional", Auth, GetPromotions);
notificationRouter.post("/promotional", Auth, SendPromotion);

export default notificationRouter;
