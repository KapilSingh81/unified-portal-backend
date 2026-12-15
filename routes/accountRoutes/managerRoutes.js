import { Router } from "express";
import { portalAuth } from "../../middleware/portalAuth.js";
import * as ctrl from "../../controller/accountController/managerController.js";

const router = Router();
router.use(...portalAuth);

/**
 * @swagger
 * tags:
 *   name: Manager
 *   description: Company sales manager management APIs
 */

/**
 * @swagger
 * /api/Manager/ManagerList:
 *   post:
 *     summary: List company managers optionally filtered by parent_user_id
 *     tags: [Manager]
 *     security:
 *       - bearerAuth: []
 *     requestBody:
 *       required: false
 *       content:
 *         application/json:
 *           schema:
 *             type: object
 *             properties:
 *               parent_user_id:
 *                 type: string
 *                 format: uuid
 *                 description: Optional parent user ID filter
 *     responses:
 *       200:
 *         description: Managers fetched successfully
 *       401:
 *         description: Unauthorized
 *       500:
 *         description: Server error
 */
router.post("/ManagerList", ctrl.ManagerList);

/**
 * @swagger
 * /api/Manager/AddManager:
 *   post:
 *     summary: Create a company manager record
 *     tags: [Manager]
 *     security:
 *       - bearerAuth: []
 *     requestBody:
 *       required: true
 *       content:
 *         application/json:
 *           schema:
 *             type: object
 *             required: [ManagerName]
 *             properties:
 *               ManagerName:
 *                 type: string
 *                 example: John Doe
 *               MobileNo:
 *                 type: string
 *                 example: "9876543210"
 *               Designation:
 *                 type: string
 *                 example: Regional Manager
 *               parent_user_id:
 *                 type: string
 *                 format: uuid
 *                 description: Parent user ID (defaults to current user)
 *     responses:
 *       201:
 *         description: Manager added successfully
 *       400:
 *         description: ManagerName is required
 *       401:
 *         description: Unauthorized
 *       409:
 *         description: Manager already exists
 *       500:
 *         description: Server error
 */
router.post("/AddManager", ctrl.AddManager);

/**
 * @swagger
 * /api/Manager/UpdateManager:
 *   post:
 *     summary: Update a company manager record
 *     tags: [Manager]
 *     security:
 *       - bearerAuth: []
 *     requestBody:
 *       required: true
 *       content:
 *         application/json:
 *           schema:
 *             type: object
 *             required: [ManagerId, ManagerName]
 *             properties:
 *               ManagerId:
 *                 type: integer
 *                 example: 1
 *               ManagerName:
 *                 type: string
 *                 example: Jane Doe
 *               MobileNo:
 *                 type: string
 *                 example: "9876543210"
 *               Designation:
 *                 type: string
 *                 example: Senior Manager
 *     responses:
 *       200:
 *         description: Manager updated successfully
 *       400:
 *         description: ManagerId and ManagerName are required
 *       401:
 *         description: Unauthorized
 *       404:
 *         description: Manager not found
 *       409:
 *         description: Manager already exists
 *       500:
 *         description: Server error
 */
router.post("/UpdateManager", ctrl.UpdateManager);

export default router;
