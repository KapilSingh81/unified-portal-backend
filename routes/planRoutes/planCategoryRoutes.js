import { Router } from "express";
import { portalAuth } from "../../middleware/portalAuth.js";
import * as ctrl from "../../controller/planController/planCategoryController.js";

const router = Router();
router.use(...portalAuth);

/**
 * @swagger
 * tags:
 *   name: Plan Category
 *   description: Plan category management APIs
 */

/**
 * @swagger
 * /api/DevicePlan/GetPlanCategoryList:
 *   get:
 *     summary: Get plan category list (scoped by user service access for non-admins)
 *     tags: [Plan Category]
 *     security:
 *       - bearerAuth: []
 *     responses:
 *       200:
 *         description: Plan categories fetched successfully
 *       401:
 *         description: Unauthorized
 *       500:
 *         description: Server error
 */
router.get("/GetPlanCategoryList", ctrl.GetPlanCategoryList);

/**
 * @swagger
 * /api/DevicePlan/GetPlanCategoryList/{planId}:
 *   get:
 *     summary: Get plan category by ID
 *     tags: [Plan Category]
 *     security:
 *       - bearerAuth: []
 *     parameters:
 *       - in: path
 *         name: planId
 *         required: true
 *         schema:
 *           type: integer
 *         example: 1
 *     responses:
 *       200:
 *         description: Plan categories fetched successfully
 *       401:
 *         description: Unauthorized
 *       500:
 *         description: Server error
 */
router.get("/GetPlanCategoryList/:planId", ctrl.GetPlanCategoryList);

/**
 * @swagger
 * /api/DevicePlan/CreatePlanCategory:
 *   post:
 *     summary: Create a plan category
 *     tags: [Plan Category]
 *     security:
 *       - bearerAuth: []
 *     requestBody:
 *       required: true
 *       content:
 *         application/json:
 *           schema:
 *             type: object
 *             required: [category_name]
 *             properties:
 *               category_name:
 *                 type: string
 *                 example: Activation
 *               action_name:
 *                 type: string
 *                 example: OP
 *     responses:
 *       201:
 *         description: Plan category created successfully
 *       400:
 *         description: category_name is required
 *       401:
 *         description: Unauthorized
 *       409:
 *         description: Plan category already exists
 *       500:
 *         description: Server error
 */
router.post("/CreatePlanCategory", ctrl.CreatePlanCategory);

/**
 * @swagger
 * /api/DevicePlan/UpdatePlanCategory:
 *   post:
 *     summary: Update a plan category
 *     tags: [Plan Category]
 *     security:
 *       - bearerAuth: []
 *     requestBody:
 *       required: true
 *       content:
 *         application/json:
 *           schema:
 *             type: object
 *             required: [pk_category_id, category_name]
 *             properties:
 *               pk_category_id:
 *                 type: integer
 *                 example: 1
 *               category_name:
 *                 type: string
 *                 example: Renewal
 *               action_name:
 *                 type: string
 *                 example: RN
 *     responses:
 *       200:
 *         description: Plan category updated successfully
 *       400:
 *         description: pk_category_id and category_name are required
 *       401:
 *         description: Unauthorized
 *       404:
 *         description: Plan category not found
 *       409:
 *         description: Plan category already exists
 *       500:
 *         description: Server error
 */
router.post("/UpdatePlanCategory", ctrl.UpdatePlanCategory);

/**
 * @swagger
 * /api/DevicePlan/DeletePlanCategory:
 *   post:
 *     summary: Soft-delete a plan category
 *     tags: [Plan Category]
 *     security:
 *       - bearerAuth: []
 *     requestBody:
 *       required: true
 *       content:
 *         application/json:
 *           schema:
 *             type: object
 *             required: [pk_category_id]
 *             properties:
 *               pk_category_id:
 *                 type: integer
 *                 example: 1
 *     responses:
 *       200:
 *         description: Plan category deleted successfully
 *       401:
 *         description: Unauthorized
 *       404:
 *         description: Plan category not found
 *       500:
 *         description: Server error
 */
router.post("/DeletePlanCategory", ctrl.DeletePlanCategory);

/**
 * @swagger
 * /api/DevicePlan/GetPlanCategoryListByIccid/{iccid}:
 *   get:
 *     summary: Get applicable plan categories by SIM ICCID
 *     tags: [Plan Category]
 *     security:
 *       - bearerAuth: []
 *     parameters:
 *       - in: path
 *         name: iccid
 *         required: true
 *         schema:
 *           type: string
 *         example: "8991000901234567890"
 *     responses:
 *       200:
 *         description: Plan categories fetched by ICCID
 *       401:
 *         description: Unauthorized
 *       404:
 *         description: SIM not found
 *       500:
 *         description: Server error
 */
router.get("/GetPlanCategoryListByIccid/:iccid", ctrl.GetPlanCategoryListByIccid);

export default router;
