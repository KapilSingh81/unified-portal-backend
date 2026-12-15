import { Router } from "express";
import { requireMenuPermission } from "../../middleware/requireMenuPermission.js";
import { portalAuth } from "../../middleware/portalAuth.js";
import * as ctrl from "../../controller/masterController/cityMasterController.js";

const router = Router();
router.use(...portalAuth);

/**
 * @swagger
 * tags:
 *   name: City Master
 *   description: City / district master APIs
 */

/**
 * @swagger
 * /api/City/AddCityData:
 *   post:
 *     summary: Add a new city/district
 *     tags: [City Master]
 *     security:
 *       - bearerAuth: []
 *     requestBody:
 *       required: true
 *       content:
 *         application/json:
 *           schema:
 *             type: object
 *             required: [pk_state_id, city_name]
 *             properties:
 *               pk_state_id:
 *                 type: integer
 *                 example: 1
 *               city_name:
 *                 type: string
 *                 example: Pune
 *     responses:
 *       201:
 *         description: City added successfully
 *       400:
 *         description: pk_state_id and city_name are required
 *       409:
 *         description: City already exists
 */
router.post("/AddCityData", requireMenuPermission(["/portal/fitment/cities", "/portal/master/location-master"], "can_add"), ctrl.AddCityData);

/**
 * @swagger
 * /api/City/UpdateCityData:
 *   post:
 *     summary: Update an existing city/district
 *     tags: [City Master]
 *     security:
 *       - bearerAuth: []
 *     requestBody:
 *       required: true
 *       content:
 *         application/json:
 *           schema:
 *             type: object
 *             required: [city_id, city_name]
 *             properties:
 *               city_id:
 *                 type: integer
 *                 example: 10
 *               city_name:
 *                 type: string
 *                 example: Pune
 *               pk_state_id:
 *                 type: integer
 *                 example: 1
 *     responses:
 *       200:
 *         description: City updated successfully
 *       400:
 *         description: city_id and city_name are required
 *       404:
 *         description: City not found
 *       409:
 *         description: City already exists
 */
router.post("/UpdateCityData", requireMenuPermission(["/portal/fitment/cities", "/portal/master/location-master"], "can_edit"), ctrl.UpdateCityData);

export default router;
