import { Router } from "express";
import { requireMenuPermission } from "../../middleware/requireMenuPermission.js";
import { portalAuth } from "../../middleware/portalAuth.js";
import * as ctrl from "../../controller/masterController/stateMasterController.js";
import { CityList } from "../../controller/masterController/cityMasterController.js";

const router = Router();
router.use(...portalAuth);

/**
 * @swagger
 * tags:
 *   name: State Master
 *   description: State and city master APIs
 */

/**
 * @swagger
 * /api/State/StateList:
 *   get:
 *     summary: Get all active states
 *     tags: [State Master]
 *     security:
 *       - bearerAuth: []
 *     parameters:
 *       - $ref: '#/components/parameters/pageNo'
 *       - $ref: '#/components/parameters/pageSize'
 *       - $ref: '#/components/parameters/searchText'
 *     responses:
 *       200:
 *         description: States fetched successfully
 *       401:
 *         description: Unauthorized
 */
router.get("/StateList", ctrl.StateList);
/**
 * @swagger
 * /api/State/AddState:
 *   post:
 *     summary: Add a new state
 *     tags: [State Master]
 *     security:
 *       - bearerAuth: []
 *     requestBody:
 *       required: true
 *       content:
 *         application/json:
 *           schema:
 *             type: object
 *             required: [StateName]
 *             properties:
 *               StateName:
 *                 type: string
 *                 example: Maharashtra
 *               CreatedBy:
 *                 type: string
 *     responses:
 *       201:
 *         description: State added successfully
 *       400:
 *         description: StateName is required
 *       409:
 *         description: State already exists
 */
router.post("/AddState", requireMenuPermission(["/portal/fitment/states", "/portal/master/location-master"], "can_add"), ctrl.AddState);

/**
 * @swagger
 * /api/State/UpdateState:
 *   post:
 *     summary: Update an existing state
 *     tags: [State Master]
 *     security:
 *       - bearerAuth: []
 *     requestBody:
 *       required: true
 *       content:
 *         application/json:
 *           schema:
 *             type: object
 *             required: [StateId, StateName]
 *             properties:
 *               StateId:
 *                 type: integer
 *                 example: 1
 *               StateName:
 *                 type: string
 *                 example: Maharashtra
 *               UpdatedBy:
 *                 type: string
 *     responses:
 *       200:
 *         description: State updated successfully
 *       400:
 *         description: StateId and StateName are required
 *       404:
 *         description: State not found
 *       409:
 *         description: State already exists
 */
router.post("/UpdateState", requireMenuPermission(["/portal/fitment/states"], "can_edit"), ctrl.UpdateState);

/**
 * @swagger
 * /api/State/CityList:
 *   post:
 *     summary: Get cities/districts optionally filtered by StateId
 *     tags: [State Master]
 *     security:
 *       - bearerAuth: []
 *     requestBody:
 *       required: false
 *       content:
 *         application/json:
 *           schema:
 *             type: object
 *             properties:
 *               pageNo:
 *                 type: integer
 *                 description: "Page to load. Left out: every row as a plain array"
 *               pageSize:
 *                 type: integer
 *               searchText:
 *                 type: string
 *               StateId:
 *                 type: integer
 *                 example: 1
 *     responses:
 *       200:
 *         description: Cities fetched successfully
 *       401:
 *         description: Unauthorized
 */
router.post("/CityList", CityList);

export default router;
