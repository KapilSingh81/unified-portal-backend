import { Router } from "express";
import { portalAuth } from "../../middleware/portalAuth.js";
import * as ctrl from "../../controller/accountController/profileController.js";

const router = Router();
router.use(...portalAuth);

/**
 * @swagger
 * tags:
 *   name: Account & Profile
 *   description: User profile, OTP verification, whitelisting, Razorpay config, and home summary APIs
 */

/**
 * @swagger
 * /api/Account/HomeDeviceSummary:
 *   post:
 *     summary: Get company-scoped home dashboard device summary metrics
 *     tags: [Account & Profile]
 *     security:
 *       - bearerAuth: []
 *     parameters:
 *       - in: query
 *         name: userId
 *         required: false
 *         schema:
 *           type: string
 *           format: uuid
 *         description: Optional target user ID
 *     requestBody:
 *       required: false
 *       content:
 *         application/json:
 *           schema:
 *             type: object
 *             properties:
 *               userId:
 *                 type: string
 *                 format: uuid
 *                 description: Optional target user ID (alias UserId)
 *     responses:
 *       200:
 *         description: Home device summary fetched
 *       401:
 *         description: Unauthorized
 *       500:
 *         description: Server error
 */
router.post("/HomeDeviceSummary", ctrl.HomeDeviceSummary);

/**
 * @swagger
 * /api/Account/Profile/GetUserProfileList:
 *   post:
 *     summary: Get a user's business profile and wallet info
 *     tags: [Account & Profile]
 *     security:
 *       - bearerAuth: []
 *     requestBody:
 *       required: false
 *       content:
 *         application/json:
 *           schema:
 *             type: object
 *             properties:
 *               userId:
 *                 type: string
 *                 format: uuid
 *                 description: Target user ID (aliases UserId, user_id; defaults to current user)
 *     responses:
 *       200:
 *         description: Profile fetched successfully
 *       401:
 *         description: Unauthorized
 *       404:
 *         description: Profile not found
 *       500:
 *         description: Server error
 */
router.post("/Profile/GetUserProfileList", ctrl.GetUserProfileList);

/**
 * @swagger
 * /api/Account/Profile/UpdateUserProfile:
 *   post:
 *     summary: Update user profile metadata
 *     tags: [Account & Profile]
 *     security:
 *       - bearerAuth: []
 *     requestBody:
 *       required: true
 *       content:
 *         application/json:
 *           schema:
 *             type: object
 *             properties:
 *               user_id:
 *                 type: string
 *                 format: uuid
 *                 description: Target user ID (defaults to current user)
 *               first_name:
 *                 type: string
 *                 description: First name (alias FirstName)
 *               last_name:
 *                 type: string
 *                 description: Last name (alias LastName)
 *               contact:
 *                 type: string
 *                 description: Mobile contact number (alias Contact)
 *               email:
 *                 type: string
 *                 format: email
 *                 description: Email address (alias Email)
 *               org_name:
 *                 type: string
 *                 description: Organization name (alias OrgName)
 *               gst_no:
 *                 type: string
 *                 description: GST number (alias GSTNo)
 *               pan_no:
 *                 type: string
 *                 description: PAN number (alias PANNo)
 *               address:
 *                 type: string
 *                 description: Business address (alias Address)
 *               pk_state_id:
 *                 type: integer
 *               pk_city_id:
 *                 type: integer
 *               pin_code:
 *                 type: string
 *                 description: Postal PIN code (alias PinCode)
 *     responses:
 *       200:
 *         description: Profile updated successfully
 *       401:
 *         description: Unauthorized
 *       403:
 *         description: Access denied
 *       404:
 *         description: User not found
 *       500:
 *         description: Server error
 */
router.post("/Profile/UpdateUserProfile", ctrl.UpdateUserProfile);

/**
 * @swagger
 * /api/Account/Profile/UpdateUserProfileImage:
 *   post:
 *     summary: Update user profile avatar image (base64)
 *     tags: [Account & Profile]
 *     security:
 *       - bearerAuth: []
 *     requestBody:
 *       required: true
 *       content:
 *         application/json:
 *           schema:
 *             type: object
 *             properties:
 *               user_id:
 *                 type: string
 *                 format: uuid
 *                 description: Target user ID (defaults to current user)
 *               ImagePath:
 *                 type: string
 *                 description: Base64-encoded image content (alias imagePath)
 *     responses:
 *       200:
 *         description: Profile image updated successfully
 *       401:
 *         description: Unauthorized
 *       403:
 *         description: Access denied
 *       404:
 *         description: User not found
 *       500:
 *         description: Server error
 */
router.post("/Profile/UpdateUserProfileImage", ctrl.UpdateUserProfileImage);

/**
 * @swagger
 * /api/Account/Profile/SendEmailOTP:
 *   post:
 *     summary: Generate and send an email verification OTP
 *     tags: [Account & Profile]
 *     security:
 *       - bearerAuth: []
 *     requestBody:
 *       required: false
 *       content:
 *         application/json:
 *           schema:
 *             type: object
 *             properties:
 *               userId:
 *                 type: string
 *                 format: uuid
 *                 description: Target user ID (alias user_id; defaults to current user)
 *     responses:
 *       200:
 *         description: Email OTP generated
 *       401:
 *         description: Unauthorized
 *       404:
 *         description: User or email not found
 *       500:
 *         description: Server error
 */
router.post("/Profile/SendEmailOTP", ctrl.SendEmailOTP);

/**
 * @swagger
 * /api/Account/Profile/VerifyEmailOTP:
 *   post:
 *     summary: Verify email verification OTP
 *     tags: [Account & Profile]
 *     security:
 *       - bearerAuth: []
 *     requestBody:
 *       required: true
 *       content:
 *         application/json:
 *           schema:
 *             type: object
 *             required: [otp]
 *             properties:
 *               user_id:
 *                 type: string
 *                 format: uuid
 *                 description: Target user ID (defaults to current user)
 *               otp:
 *                 type: string
 *                 example: "123456"
 *     responses:
 *       200:
 *         description: Email verified successfully
 *       400:
 *         description: Invalid OTP
 *       401:
 *         description: Unauthorized
 *       404:
 *         description: User not found
 *       500:
 *         description: Server error
 */
router.post("/Profile/VerifyEmailOTP", ctrl.VerifyEmailOTP);

/**
 * @swagger
 * /api/Account/Profile/SendMobileOTP:
 *   post:
 *     summary: Generate and send a mobile verification OTP via SMS
 *     tags: [Account & Profile]
 *     security:
 *       - bearerAuth: []
 *     requestBody:
 *       required: false
 *       content:
 *         application/json:
 *           schema:
 *             type: object
 *             properties:
 *               userId:
 *                 type: string
 *                 format: uuid
 *                 description: Target user ID (alias user_id; defaults to current user)
 *     responses:
 *       200:
 *         description: Mobile OTP sent
 *       401:
 *         description: Unauthorized
 *       404:
 *         description: User or mobile not found
 *       500:
 *         description: Server error
 */
router.post("/Profile/SendMobileOTP", ctrl.SendMobileOTP);

/**
 * @swagger
 * /api/Account/Profile/GetWhiteListingSelf:
 *   get:
 *     summary: Get current user's default IP/mobile whitelist configuration
 *     tags: [Account & Profile]
 *     security:
 *       - bearerAuth: []
 *     responses:
 *       200:
 *         description: Whitelist profile fetched successfully
 *       401:
 *         description: Unauthorized
 *       500:
 *         description: Server error
 */
router.get("/Profile/GetWhiteListingSelf", ctrl.GetWhiteListingSelf);

/**
 * @swagger
 * /api/Account/Profile/UpdateWhiteListingSelf:
 *   post:
 *     summary: Create or update current user's default IP/mobile whitelist configuration
 *     tags: [Account & Profile]
 *     security:
 *       - bearerAuth: []
 *     requestBody:
 *       required: true
 *       content:
 *         application/json:
 *           schema:
 *             type: object
 *             required: [Mob_2]
 *             properties:
 *               IP1:
 *                 type: string
 *                 example: device.gpssoftware.in
 *               IP2:
 *                 type: string
 *                 example: aisdevice.hawkeyeway.com
 *               IP3:
 *                 type: string
 *                 example: Siwi.in
 *               IP4:
 *                 type: string
 *                 example: tracking.livepin.in
 *               Mob_1:
 *                 type: string
 *                 example: "9266753852"
 *               Mob_2:
 *                 type: string
 *                 example: "9876543210"
 *               Mob_3:
 *                 type: string
 *               Mob_4:
 *                 type: string
 *     responses:
 *       200:
 *         description: Whitelist profile updated or saved
 *       400:
 *         description: Mob_2 is required
 *       401:
 *         description: Unauthorized
 *       500:
 *         description: Server error
 */
router.post("/Profile/UpdateWhiteListingSelf", ctrl.UpdateWhiteListingSelf);

/**
 * @swagger
 * /api/Account/User/UpdateUserRazorPayData:
 *   post:
 *     summary: Update user Razorpay configuration
 *     tags: [Account & Profile]
 *     security:
 *       - bearerAuth: []
 *     requestBody:
 *       required: true
 *       content:
 *         application/json:
 *           schema:
 *             type: object
 *             properties:
 *               user_id:
 *                 type: string
 *                 format: uuid
 *                 description: Target user ID (defaults to current user)
 *               razor_pay_code:
 *                 type: string
 *               razor_pay_status:
 *                 type: boolean
 *     responses:
 *       200:
 *         description: Razorpay configuration updated
 *       401:
 *         description: Unauthorized
 *       403:
 *         description: Access denied
 *       404:
 *         description: User not found
 *       500:
 *         description: Server error
 */
router.post("/User/UpdateUserRazorPayData", ctrl.UpdateUserRazorPayData);

export default router;
