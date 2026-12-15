import { Router } from "express";
import { portalAuth } from "../../middleware/portalAuth.js";
import * as ctrl from "../../controller/masterController/simProfileMasterController.js";

const router = Router();
router.use(...portalAuth);

/**
 * @swagger
 * tags:
 *   name: SIM Profile Master
 *   description: SIM profile master APIs
 */

/**
 * @swagger
 * /api/MasterSimProfile/GetAllSimProfileService:
 *   get:
 *     summary: Get paginated list of SIM profiles
 *     tags: [SIM Profile Master]
 *     security:
 *       - bearerAuth: []
 *     parameters:
 *       - in: query
 *         name: pageNumber
 *         required: false
 *         schema:
 *           type: integer
 *           default: 1
 *       - in: query
 *         name: pageSize
 *         required: false
 *         schema:
 *           type: integer
 *           default: 25
 *       - in: query
 *         name: search
 *         required: false
 *         schema:
 *           type: string
 *     responses:
 *       200:
 *         description: SIM profiles fetched successfully
 *       401:
 *         description: Unauthorized
 */
router.get("/GetAllSimProfileService", ctrl.GetAllSimProfileService);

/**
 * @swagger
 * /api/MasterSimProfile/CreateSimProfileMaster:
 *   post:
 *     summary: Create a new SIM profile master record
 *     tags: [SIM Profile Master]
 *     security:
 *       - bearerAuth: []
 *     requestBody:
 *       required: true
 *       content:
 *         application/json:
 *           schema:
 *             type: object
 *             required: [sim_profile_name]
 *             properties:
 *               sim_profile_name:
 *                 type: string
 *                 example: Dual M2M Airtel+BSNL
 *               first_sim_profile:
 *                 type: string
 *                 example: Airtel
 *               second_sim_profile:
 *                 type: string
 *                 example: BSNL
 *               third_sim_profile:
 *                 type: string
 *     responses:
 *       201:
 *         description: SIM profile created successfully
 *       400:
 *         description: sim_profile_name is required
 *       409:
 *         description: SIM profile name already exists
 */
router.post("/CreateSimProfileMaster", ctrl.CreateSimProfileMaster);

/**
 * @swagger
 * /api/MasterSimProfile/UpdateSimProfileMaster:
 *   post:
 *     summary: Update an existing SIM profile master record
 *     tags: [SIM Profile Master]
 *     security:
 *       - bearerAuth: []
 *     requestBody:
 *       required: true
 *       content:
 *         application/json:
 *           schema:
 *             type: object
 *             required: [pk_sim_profile_id]
 *             properties:
 *               pk_sim_profile_id:
 *                 type: integer
 *                 example: 1
 *               sim_profile_name:
 *                 type: string
 *               first_sim_profile:
 *                 type: string
 *               second_sim_profile:
 *                 type: string
 *               third_sim_profile:
 *                 type: string
 *     responses:
 *       200:
 *         description: SIM profile updated successfully
 *       404:
 *         description: SIM profile not found
 */
router.post("/UpdateSimProfileMaster", ctrl.UpdateSimProfileMaster);

/**
 * @swagger
 * /api/MasterSimProfile/DeleteSimProfileMaster:
 *   get:
 *     summary: Soft-delete a SIM profile master record by query ID
 *     tags: [SIM Profile Master]
 *     security:
 *       - bearerAuth: []
 *     parameters:
 *       - in: query
 *         name: id
 *         required: true
 *         schema:
 *           type: integer
 *         example: 1
 *     responses:
 *       200:
 *         description: SIM profile deleted successfully
 *       404:
 *         description: SIM profile not found
 */
router.get("/DeleteSimProfileMaster", ctrl.DeleteSimProfileMaster);

/**
 * @swagger
 * /api/MasterSimProfile/{id}:
 *   get:
 *     summary: Get a SIM profile master record by ID
 *     tags: [SIM Profile Master]
 *     security:
 *       - bearerAuth: []
 *     parameters:
 *       - in: path
 *         name: id
 *         required: true
 *         schema:
 *           type: integer
 *         example: 1
 *     responses:
 *       200:
 *         description: SIM profile fetched successfully
 *       404:
 *         description: SIM profile not found
 */
router.get("/:id", ctrl.GetSimProfileById);

export default router;
