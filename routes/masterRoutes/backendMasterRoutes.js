import { requireMenuPermission } from "../../middleware/requireMenuPermission.js";
import { Router } from "express";
import { portalAuth } from "../../middleware/portalAuth.js";
import * as ctrl from "../../controller/masterController/backendMasterController.js";

const router = Router();
router.use(...portalAuth);

/**
 * @swagger
 * tags:
 *   name: Backend Master
 *   description: Backend server master APIs
 */

/**
 * @swagger
 * /api/Backend/BackendList:
 *   get:
 *     summary: Get all active backend servers
 *     tags: [Backend Master]
 *     security:
 *       - bearerAuth: []
 *     parameters:
 *       - $ref: '#/components/parameters/pageNo'
 *       - $ref: '#/components/parameters/pageSize'
 *       - $ref: '#/components/parameters/searchText'
 *     responses:
 *       200:
 *         description: Backends fetched successfully
 *       401:
 *         description: Unauthorized
 */
router.get("/BackendList", ctrl.BackendList);

/**
 * @swagger
 * /api/Backend/AddBackend:
 *   post:
 *     summary: Add a new backend server
 *     tags: [Backend Master]
 *     security:
 *       - bearerAuth: []
 *     requestBody:
 *       required: true
 *       content:
 *         application/json:
 *           schema:
 *             type: object
 *             required: [BackendName]
 *             properties:
 *               BackendName:
 *                 type: string
 *                 example: VAHAN-PROD
 *     responses:
 *       201:
 *         description: Backend added successfully
 *       400:
 *         description: BackendName is required
 *       409:
 *         description: Backend already exists
 */
router.post("/AddBackend", ctrl.AddBackend);

/**
 * @swagger
 * /api/Backend/UpdateBackend:
 *   post:
 *     summary: Update an existing backend server
 *     tags: [Backend Master]
 *     security:
 *       - bearerAuth: []
 *     requestBody:
 *       required: true
 *       content:
 *         application/json:
 *           schema:
 *             type: object
 *             required: [BackendId, BackendName]
 *             properties:
 *               BackendId:
 *                 type: integer
 *                 example: 1
 *               BackendName:
 *                 type: string
 *                 example: VAHAN-PROD
 *     responses:
 *       200:
 *         description: Backend updated successfully
 *       400:
 *         description: BackendId and BackendName are required
 *       404:
 *         description: Backend not found
 *       409:
 *         description: Backend already exists
 */
router.post("/UpdateBackend", requireMenuPermission(["/portal/inventory/backends"], "can_edit"), ctrl.UpdateBackend);

/**
 * @swagger
 * /api/Backend/DeleteBackendData:
 *   post:
 *     summary: Soft-delete a backend server
 *     tags: [Backend Master]
 *     security:
 *       - bearerAuth: []
 *     requestBody:
 *       required: true
 *       content:
 *         application/json:
 *           schema:
 *             type: object
 *             required: [BackendId]
 *             properties:
 *               BackendId:
 *                 type: integer
 *                 example: 1
 *     responses:
 *       200:
 *         description: Backend deleted successfully
 *       400:
 *         description: Cannot delete backend while referenced by SIMs or customer plans
 *       404:
 *         description: Backend not found
 */
router.post("/DeleteBackendData", requireMenuPermission(["/portal/inventory/backends"], "can_delete"), ctrl.DeleteBackendData);

export default router;
