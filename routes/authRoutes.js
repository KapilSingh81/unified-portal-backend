import express from "express";
import { login, logout } from "../controller/authController.js";
import { signup, signupSendOtp } from "../controller/signupController.js";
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

/**
 * @swagger
 * /api/auth/signup/send-otp:
 *   post:
 *     summary: Customer signup step 1 - send a random 4-digit OTP to this phone as a push notification
 *     tags: [Auth]
 *     requestBody:
 *       required: true
 *       content:
 *         application/json:
 *           schema:
 *             type: object
 *             required: [contact, fcm_token]
 *             properties:
 *               contact:
 *                 type: string
 *                 example: "9000000000"
 *               fcm_token:
 *                 type: string
 *                 description: Firebase token of this phone; the OTP comes here (also in data.otp, with data.type SIGNUP_OTP)
 *     responses:
 *       200:
 *         description: OTP sent; returns contact, expires_in and resend_after (seconds)
 *       400:
 *         description: Invalid or already registered mobile number, or invalid fcm_token
 *       429:
 *         description: Asked again too soon
 *       503:
 *         description: The OTP could not be sent, or the signup manufacturer or its Customer role is missing
 */
authRouter.post("/signup/send-otp", signupSendOtp);

/**
 * @swagger
 * /api/auth/signup:
 *   post:
 *     summary: Customer signup step 2 - check the OTP and create the customer in User Master
 *     description: Company, role and parent come from the DB; the app cannot choose them. Login afterwards with /api/auth/login.
 *     tags: [Auth]
 *     requestBody:
 *       required: true
 *       content:
 *         application/json:
 *           schema:
 *             type: object
 *             required: [contact, otp, firstName, email, password]
 *             properties:
 *               contact:
 *                 type: string
 *                 example: "9000000000"
 *               otp:
 *                 type: string
 *                 example: "4827"
 *               firstName:
 *                 type: string
 *                 example: Test
 *               lastName:
 *                 type: string
 *                 example: Customer
 *               email:
 *                 type: string
 *                 format: email
 *                 example: customer@example.com
 *               password:
 *                 type: string
 *                 minLength: 6
 *                 example: Test@123
 *               user_name:
 *                 type: string
 *                 description: Login name; the mobile number when not sent
 *               profile:
 *                 type: object
 *                 description: Optional customer details, same as /api/user/create (address, pk_state_id, pk_city_id, pin_code, ...)
 *     responses:
 *       201:
 *         description: Customer created
 *       400:
 *         description: Missing or invalid field, already registered, or wrong / expired OTP
 *       429:
 *         description: Too many wrong OTP tries
 *       503:
 *         description: The signup manufacturer or its Customer role is missing
 */
authRouter.post("/signup", signup);

export default authRouter;