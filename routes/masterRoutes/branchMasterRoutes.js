import { Router } from "express";
import { portalAuth } from "../../middleware/portalAuth.js";
import * as ctrl from "../../controller/masterController/branchMasterController.js";

const router = Router();
router.use(...portalAuth);

/**
 * @swagger
 * tags:
 *   name: Branch Master
 *   description: Company branch master APIs
 */

/**
 * @swagger
 * /api/branch:
 *   get:
 *     summary: Get all active branches for the authenticated company
 *     tags: [Branch Master]
 *     security:
 *       - bearerAuth: []
 *     responses:
 *       200:
 *         description: Branches fetched successfully
 *       401:
 *         description: Unauthorized
 */
router.get("/", ctrl.GetAllBranches);

/**
 * @swagger
 * /api/branch/{id}:
 *   get:
 *     summary: Get a branch by ID
 *     tags: [Branch Master]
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
 *         description: Branch fetched successfully
 *       404:
 *         description: Branch not found
 */
router.get("/:id", ctrl.GetBranchById);

/**
 * @swagger
 * /api/branch:
 *   post:
 *     summary: Create a new branch
 *     tags: [Branch Master]
 *     security:
 *       - bearerAuth: []
 *     requestBody:
 *       required: true
 *       content:
 *         application/json:
 *           schema:
 *             type: object
 *             required: [branch_name]
 *             properties:
 *               branch_name:
 *                 type: string
 *                 example: Mumbai Head Office
 *               short_name:
 *                 type: string
 *                 example: MUM-HO
 *               company_id:
 *                 type: string
 *                 format: uuid
 *                 description: Optional company UUID (SuperAdmin only)
 *     responses:
 *       201:
 *         description: Branch created successfully
 *       400:
 *         description: Invalid input
 */
router.post("/", ctrl.AddBranch);

/**
 * @swagger
 * /api/branch:
 *   put:
 *     summary: Update an existing branch
 *     tags: [Branch Master]
 *     security:
 *       - bearerAuth: []
 *     requestBody:
 *       required: true
 *       content:
 *         application/json:
 *           schema:
 *             type: object
 *             required: [pk_branch_id]
 *             properties:
 *               pk_branch_id:
 *                 type: integer
 *                 example: 1
 *               branch_name:
 *                 type: string
 *                 example: Mumbai West Branch
 *               short_name:
 *                 type: string
 *                 example: MUM-W
 *     responses:
 *       200:
 *         description: Branch updated successfully
 *       404:
 *         description: Branch not found
 */
router.put("/", ctrl.UpdateBranch);

/**
 * @swagger
 * /api/branch/{id}:
 *   delete:
 *     summary: Soft-delete a branch by ID
 *     tags: [Branch Master]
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
 *         description: Branch deleted successfully
 *       404:
 *         description: Branch not found
 */
router.delete("/:id", ctrl.DeleteBranch);

export default router;
