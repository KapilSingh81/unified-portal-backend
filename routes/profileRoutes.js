import express from 'express';
import Auth from '../middleware/auth.js';
import { ChangePassword, Get, Update } from '../controller/profileController.js';

const profileRouter = express.Router();

/**
 * @swagger
 * /api/profile:
 *   get:
 *     summary: Own details of the logged-in user (Aadhaar masked)
 *     tags: [Profile]
 *     security:
 *       - bearerAuth: []
 *     responses:
 *       200:
 *         description: Own details
 */
profileRouter.get('/', Auth, Get);

/**
 * @swagger
 * /api/profile/update:
 *   put:
 *     summary: Update own details. Company name, GST, PAN, Aadhaar, username and role cannot be changed here.
 *     tags: [Profile]
 *     security:
 *       - bearerAuth: []
 *     requestBody:
 *       required: true
 *       content:
 *         application/json:
 *           schema:
 *             type: object
 *             required: [firstName, email]
 *             properties:
 *               firstName: { type: string }
 *               lastName: { type: string }
 *               email: { type: string }
 *               contact: { type: string }
 *               profile:
 *                 type: object
 *                 properties:
 *                   address: { type: string }
 *                   pk_state_id: { type: integer }
 *                   pk_city_id: { type: integer }
 *                   pin_code: { type: string }
 *                   date_of_birth: { type: string, format: date }
 *                   gender: { type: string, enum: [Male, Female, Other] }
 *                   father_name: { type: string }
 *                   alternate_mobile: { type: string }
 *     responses:
 *       200:
 *         description: Saved
 *       400:
 *         description: Validation error, or email / mobile already used
 */
profileRouter.put('/update', Auth, Update);

/**
 * @swagger
 * /api/profile/change-password:
 *   post:
 *     summary: Change own password
 *     tags: [Profile]
 *     security:
 *       - bearerAuth: []
 *     requestBody:
 *       required: true
 *       content:
 *         application/json:
 *           schema:
 *             type: object
 *             required: [current_password, new_password]
 *             properties:
 *               current_password: { type: string }
 *               new_password: { type: string, minLength: 6 }
 *     responses:
 *       200:
 *         description: Password changed
 *       400:
 *         description: Current password is wrong, or the new one is not valid
 */
profileRouter.post('/change-password', Auth, ChangePassword);

export default profileRouter;
