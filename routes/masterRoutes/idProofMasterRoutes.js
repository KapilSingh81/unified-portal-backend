import { Router } from "express";
import { portalAuth } from "../../middleware/portalAuth.js";
import * as ctrl from "../../controller/masterController/idProofMasterController.js";

const router = Router();
router.use(...portalAuth);

/**
 * @swagger
 * tags:
 *   name: ID Proof Master
 *   description: ID proof type master APIs
 */

/**
 * @swagger
 * /api/IDProof/GetIDProofList:
 *   get:
 *     summary: Get all ID proof types
 *     tags: [ID Proof Master]
 *     security:
 *       - bearerAuth: []
 *     responses:
 *       200:
 *         description: ID proof types fetched successfully
 *       401:
 *         description: Unauthorized
 */
router.get("/GetIDProofList", ctrl.GetIDProofList);

/**
 * @swagger
 * /api/IDProof/GetIDProofById:
 *   get:
 *     summary: Get a single ID proof type by ID
 *     tags: [ID Proof Master]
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
 *         description: ID proof type fetched successfully
 *       404:
 *         description: ID proof type not found
 */
router.get("/GetIDProofById", ctrl.GetIDProofById);

/**
 * @swagger
 * /api/IDProof/AddIdProof:
 *   post:
 *     summary: Add a new ID proof type
 *     tags: [ID Proof Master]
 *     security:
 *       - bearerAuth: []
 *     requestBody:
 *       required: true
 *       content:
 *         application/json:
 *           schema:
 *             type: object
 *             required: [IdType]
 *             properties:
 *               IdType:
 *                 type: string
 *                 example: Aadhaar Card
 *     responses:
 *       201:
 *         description: ID Proof Type added successfully
 *       400:
 *         description: IdType is required
 *       409:
 *         description: ID Proof Type already exists
 */
router.post("/AddIdProof", ctrl.AddIdProof);

/**
 * @swagger
 * /api/IDProof/UpdateIdProof:
 *   post:
 *     summary: Update an existing ID proof type
 *     tags: [ID Proof Master]
 *     security:
 *       - bearerAuth: []
 *     requestBody:
 *       required: true
 *       content:
 *         application/json:
 *           schema:
 *             type: object
 *             required: [Id, IdType]
 *             properties:
 *               Id:
 *                 type: integer
 *                 example: 1
 *               IdType:
 *                 type: string
 *                 example: PAN Card
 *     responses:
 *       200:
 *         description: ID Proof Type updated successfully
 *       404:
 *         description: ID Proof Type not found
 */
router.post("/UpdateIdProof", ctrl.UpdateIdProof);

/**
 * @swagger
 * /api/IDProof/DeleteIdProof:
 *   delete:
 *     summary: Delete an ID proof type by ID
 *     tags: [ID Proof Master]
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
 *         description: ID Proof Type deleted successfully
 *       404:
 *         description: ID Proof Type not found
 */
router.delete("/DeleteIdProof", ctrl.DeleteIdProof);

export default router;
