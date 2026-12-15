import { Router } from "express";
import { portalAuth } from "../../middleware/portalAuth.js";
import * as ctrl from "../../controller/planController/planSubCategoryController.js";

const router = Router();
router.use(...portalAuth);

/**
 * @swagger
 * tags:
 *   name: Plan SubCategory
 *   description: Plan subcategory management APIs
 */

/**
 * @swagger
 * /api/DevicePlanSubCategory/GetPlanSubCategoryList:
 *   get:
 *     summary: Get all active plan subcategories
 *     tags: [Plan SubCategory]
 *     security:
 *       - bearerAuth: []
 *     responses:
 *       200:
 *         description: Plan subcategories fetched successfully
 *       401:
 *         description: Unauthorized
 *       500:
 *         description: Server error
 */
router.get("/GetPlanSubCategoryList", ctrl.GetPlanSubCategoryList);

/**
 * @swagger
 * /api/DevicePlanSubCategory/GetPlanSubCategoryList/{categoryId}/{subcategoryId}:
 *   get:
 *     summary: Get plan subcategories filtered by categoryId and/or subcategoryId
 *     tags: [Plan SubCategory]
 *     security:
 *       - bearerAuth: []
 *     parameters:
 *       - in: path
 *         name: categoryId
 *         required: true
 *         schema:
 *           type: integer
 *         description: Plan category ID (0 for all)
 *         example: 1
 *       - in: path
 *         name: subcategoryId
 *         required: true
 *         schema:
 *           type: integer
 *         description: Plan subcategory ID (0 for all)
 *         example: 0
 *     responses:
 *       200:
 *         description: Plan subcategories fetched successfully
 *       401:
 *         description: Unauthorized
 *       500:
 *         description: Server error
 */
router.get("/GetPlanSubCategoryList/:categoryId/:subcategoryId", ctrl.GetPlanSubCategoryList);

/**
 * @swagger
 * /api/DevicePlanSubCategory/CreatePlanSubCategory:
 *   post:
 *     summary: Create a plan subcategory
 *     tags: [Plan SubCategory]
 *     security:
 *       - bearerAuth: []
 *     requestBody:
 *       required: true
 *       content:
 *         application/json:
 *           schema:
 *             type: object
 *             required: [fk_category_id, sub_category_name, validityInDays]
 *             properties:
 *               fk_category_id:
 *                 type: integer
 *                 example: 1
 *               sub_category_name:
 *                 type: string
 *                 example: 1 Year Plan
 *               validityInDays:
 *                 type: integer
 *                 minimum: 1
 *                 example: 365
 *     responses:
 *       201:
 *         description: Plan subcategory created successfully
 *       400:
 *         description: Missing or invalid fields
 *       401:
 *         description: Unauthorized
 *       409:
 *         description: Plan subcategory already exists
 *       500:
 *         description: Server error
 */
router.post("/CreatePlanSubCategory", ctrl.CreatePlanSubCategory);

/**
 * @swagger
 * /api/DevicePlanSubCategory/UpdatePlanSubCategory:
 *   post:
 *     summary: Update a plan subcategory
 *     tags: [Plan SubCategory]
 *     security:
 *       - bearerAuth: []
 *     requestBody:
 *       required: true
 *       content:
 *         application/json:
 *           schema:
 *             type: object
 *             required: [pk_sub_category_id, sub_category_name, validityInDays]
 *             properties:
 *               pk_sub_category_id:
 *                 type: integer
 *                 example: 1
 *               sub_category_name:
 *                 type: string
 *                 example: 2 Year Plan
 *               validityInDays:
 *                 type: integer
 *                 minimum: 1
 *                 example: 730
 *     responses:
 *       200:
 *         description: Plan subcategory updated successfully
 *       400:
 *         description: Missing or invalid fields
 *       401:
 *         description: Unauthorized
 *       404:
 *         description: Plan subcategory not found
 *       409:
 *         description: Plan subcategory already exists
 *       500:
 *         description: Server error
 */
router.post("/UpdatePlanSubCategory", ctrl.UpdatePlanSubCategory);

/**
 * @swagger
 * /api/DevicePlanSubCategory/DeletePlanSubCategory:
 *   post:
 *     summary: Soft-delete a plan subcategory
 *     tags: [Plan SubCategory]
 *     security:
 *       - bearerAuth: []
 *     requestBody:
 *       required: true
 *       content:
 *         application/json:
 *           schema:
 *             type: object
 *             required: [pk_sub_category_id]
 *             properties:
 *               pk_sub_category_id:
 *                 type: integer
 *                 example: 1
 *     responses:
 *       200:
 *         description: Plan subcategory deleted successfully
 *       401:
 *         description: Unauthorized
 *       404:
 *         description: Plan subcategory not found
 *       500:
 *         description: Server error
 */
router.post("/DeletePlanSubCategory", ctrl.DeletePlanSubCategory);

export default router;
