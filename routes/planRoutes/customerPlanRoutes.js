import { Router } from "express";
import { portalAuth } from "../../middleware/portalAuth.js";
import * as ctrl from "../../controller/planController/customerPlanController.js";

const router = Router();
router.use(...portalAuth);

/**
 * @swagger
 * tags:
 *   name: Customer Plan
 *   description: Customer plan mapping and default plan APIs
 */

/**
 * @swagger
 * /api/CustomerPlan/CustomerPlanCreate:
 *   post:
 *     summary: Create a customer plan mapping
 *     tags: [Customer Plan]
 *     security:
 *       - bearerAuth: []
 *     requestBody:
 *       required: true
 *       content:
 *         application/json:
 *           schema:
 *             type: object
 *             required: [CategoryId, SubCategoryId, DeviceCategoryId, DeviceSubCategoryId, PlanRate]
 *             properties:
 *               user_id:
 *                 type: string
 *                 format: uuid
 *                 description: Target user ID (aliases CustomerId, customerId; defaults to current user)
 *               CategoryId:
 *                 type: integer
 *                 description: Plan category ID (alias categoryId)
 *                 example: 1
 *               SubCategoryId:
 *                 type: integer
 *                 description: Plan subcategory ID (alias subCategoryId)
 *                 example: 2
 *               DeviceCategoryId:
 *                 type: integer
 *                 description: Device category ID (alias deviceCategoryId)
 *                 example: 1
 *               DeviceSubCategoryId:
 *                 type: integer
 *                 description: Device subcategory ID (alias deviceSubCategoryId)
 *                 example: 3
 *               IntegratorCode:
 *                 type: integer
 *                 description: SIM integrator code (alias integratorCode, default 0)
 *                 example: 1
 *               BackendId:
 *                 type: integer
 *                 description: Backend master ID (alias backendId, default 0)
 *                 example: 1
 *               SimProfileId:
 *                 type: integer
 *                 description: SIM profile ID (alias simProfileId, default 0)
 *                 example: 1
 *               PlanRate:
 *                 type: number
 *                 description: Plan rate (> 0 and <= 10000; alias planRate)
 *                 example: 250
 *               Days:
 *                 type: integer
 *                 minimum: 1
 *                 maximum: 1000
 *                 description: Plan validity days (alias days, default 1)
 *                 example: 365
 *     responses:
 *       201:
 *         description: Device plan created successfully
 *       400:
 *         description: Invalid Days, PlanRate, or master references
 *       401:
 *         description: Unauthorized
 *       403:
 *         description: Cross-company plan configuration denied
 *       404:
 *         description: User not found
 *       409:
 *         description: User device plan already exists
 *       500:
 *         description: Server error
 */
router.post("/CustomerPlanCreate", ctrl.CustomerPlanCreate);

/**
 * @swagger
 * /api/CustomerPlan/CustomerPlanUpdate:
 *   post:
 *     summary: Update a customer plan mapping
 *     tags: [Customer Plan]
 *     security:
 *       - bearerAuth: []
 *     requestBody:
 *       required: true
 *       content:
 *         application/json:
 *           schema:
 *             type: object
 *             required: [PlanId]
 *             properties:
 *               PlanId:
 *                 type: integer
 *                 description: Plan ID (alias pk_plan_id)
 *                 example: 10
 *               CategoryId:
 *                 type: integer
 *                 description: Plan category ID (alias fk_category_id)
 *               SubCategoryId:
 *                 type: integer
 *                 description: Plan subcategory ID (alias fk_sub_category_id)
 *               DeviceCategoryId:
 *                 type: integer
 *                 description: Device category ID (alias fk_device_category_id)
 *               DeviceSubCategoryId:
 *                 type: integer
 *                 description: Device subcategory ID (alias fk_device_subcategory_id)
 *               IntegratorCode:
 *                 type: integer
 *                 description: SIM integrator code (alias fk_integrator_code)
 *               BackendId:
 *                 type: integer
 *                 description: Backend master ID (alias fk_backend_id)
 *               SimProfileId:
 *                 type: integer
 *                 description: SIM profile ID (alias fk_sim_profile_id)
 *               Days:
 *                 type: integer
 *                 description: Validity days (alias days)
 *               ExtraDays:
 *                 type: integer
 *                 description: Extra days (alias extra_days)
 *               PlanRate:
 *                 type: number
 *                 description: Plan rate (alias plan_rate)
 *               PlanStartDate:
 *                 type: string
 *                 format: date-time
 *               PlanEndDate:
 *                 type: string
 *                 format: date-time
 *               IsActive:
 *                 type: boolean
 *     responses:
 *       200:
 *         description: User plan updated successfully
 *       400:
 *         description: Invalid CategoryId or SubCategoryId
 *       401:
 *         description: Unauthorized
 *       404:
 *         description: User plan not found
 *       500:
 *         description: Server error
 */
router.post("/CustomerPlanUpdate", ctrl.CustomerPlanUpdate);

/**
 * @swagger
 * /api/CustomerPlan/CustomerPlanDelete:
 *   post:
 *     summary: Delete a customer plan mapping
 *     tags: [Customer Plan]
 *     security:
 *       - bearerAuth: []
 *     requestBody:
 *       required: true
 *       content:
 *         application/json:
 *           schema:
 *             type: object
 *             required: [pk_plan_id]
 *             properties:
 *               pk_plan_id:
 *                 type: integer
 *                 example: 10
 *     responses:
 *       200:
 *         description: User plan deleted successfully
 *       401:
 *         description: Unauthorized
 *       404:
 *         description: User plan not found
 *       500:
 *         description: Server error
 */
router.post("/CustomerPlanDelete", ctrl.CustomerPlanDelete);

/**
 * @swagger
 * /api/CustomerPlan/CustomerPlanList/{custId}:
 *   get:
 *     summary: List plans configured for a customer
 *     tags: [Customer Plan]
 *     security:
 *       - bearerAuth: []
 *     parameters:
 *       - in: path
 *         name: custId
 *         required: true
 *         schema:
 *           type: string
 *           format: uuid
 *         description: Customer user ID
 *         example: 3f2b8c1e-9a4d-4e6b-8f21-7c5d0a1b2e34
 *     responses:
 *       200:
 *         description: Customer plans fetched successfully
 *       401:
 *         description: Unauthorized
 *       500:
 *         description: Server error
 */
router.get("/CustomerPlanList/:custId", ctrl.CustomerPlanList);

/**
 * @swagger
 * /api/CustomerPlan/SetDefaultCustomerPlan/{custId}:
 *   get:
 *     summary: Assign default plans to a customer
 *     tags: [Customer Plan]
 *     security:
 *       - bearerAuth: []
 *     parameters:
 *       - in: path
 *         name: custId
 *         required: true
 *         schema:
 *           type: string
 *           format: uuid
 *         description: Customer user ID
 *         example: 3f2b8c1e-9a4d-4e6b-8f21-7c5d0a1b2e34
 *     responses:
 *       200:
 *         description: Default user plans applied successfully
 *       401:
 *         description: Unauthorized
 *       403:
 *         description: Access denied for cross-company user
 *       404:
 *         description: User not found or no default plans configured
 *       500:
 *         description: Server error
 */
router.get("/SetDefaultCustomerPlan/:custId", ctrl.SetDefaultCustomerPlan);

export default router;
