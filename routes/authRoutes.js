import express from "express";
import { login, logout } from "../controller/authController.js";
import Auth from "../middleware/auth.js";

const authRouter = express.Router();

/**
 * @swagger
 * /api/auth/login:
 *   post:
 *     summary: Login with username and password
 *     tags: [Auth]
 *     requestBody:
 *       required: true
 *       content:
 *         application/json:
 *           schema:
 *             type: object
 *             required: [username, password]
 *             properties:
 *               username:
 *                 type: string
 *                 example: skyAdmin
 *               password:
 *                 type: string
 *                 example: "admin@123"
 *               type:
 *                 type: string
 *                 enum: [web, mobile]
 *                 description: Where the user logs in from
 *               fcm_token:
 *                 type: string
 *                 description: Firebase token of the phone (mobile app only, optional)
 *               device_id:
 *                 type: string
 *                 description: Fixed id of the phone, so logging in again on it does not use another place
 *               device_name:
 *                 type: string
 *                 example: Samsung Galaxy S24
 *                 description: Shown in the device list when the limit is reached
 *               logout_device_id:
 *                 type: string
 *                 format: uuid
 *                 description: id of the device to logout, taken from the 409 response
 *     responses:
 *       200:
 *         description: Login successful, returns user and JWT token (and fcm_registered when fcm_token was sent)
 *       400:
 *         description: Invalid credentials, missing fields or invalid type
 *       409:
 *         description: Already logged in on 5 phones; errors.devices lists them (id, device_name, login_at)
 */
authRouter.post("/login", login);

/**
 * @swagger
 * /api/auth/logout:
 *   post:
 *     summary: Logout this device only (the sent token is revoked and its phone stops getting notifications; other logins of the same user keep working)
 *     tags: [Auth]
 *     security:
 *       - bearerAuth: []
 *     responses:
 *       200:
 *         description: Logout successfully
 *       400:
 *         description: Token is required
 *       401:
 *         description: Unauthorized or token already revoked
 */
authRouter.post('/logout', Auth, logout);

export default authRouter;