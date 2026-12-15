import { Router } from "express";
import { portalAuth } from "../../middleware/portalAuth.js";
import * as ctrl from "../../controller/planController/devicePlanController.js";

const router = Router();
router.use(...portalAuth);

/**
 * @swagger
 * tags:
 *   name: Device Plan
 *   description: Device and customer plan configuration APIs
 */

/**
 * @swagger
 * /api/DevicePlanUpload/CreateDevicePlan:
 *   post:
 *     summary: Create a device/customer plan entry
 *     tags: [Device Plan]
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
router.post("/CreateDevicePlan", ctrl.CreateDevicePlan);

/**
 * @swagger
 * /api/DevicePlanUpload/GetCustomerPlans:
 *   get:
 *     summary: List customer plans with pagination and search
 *     tags: [Device Plan]
 *     security:
 *       - bearerAuth: []
 *     parameters:
 *       - in: query
 *         name: pageNumber
 *         required: false
 *         schema:
 *           type: integer
 *           default: 1
 *         example: 1
 *       - in: query
 *         name: pageSize
 *         required: false
 *         schema:
 *           type: integer
 *           default: 10
 *           maximum: 200
 *         example: 10
 *       - in: query
 *         name: search
 *         required: false
 *         schema:
 *           type: string
 *         example: ""
 *     responses:
 *       200:
 *         description: Customer plans fetched successfully
 *       401:
 *         description: Unauthorized
 *       500:
 *         description: Server error
 */
router.get("/GetCustomerPlans", ctrl.GetCustomerPlans);

/**
 * @swagger
 * /api/DevicePlanUpload/UpdateCustomerPlan:
 *   put:
 *     summary: Update a customer device plan entry
 *     tags: [Device Plan]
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
router.put("/UpdateCustomerPlan", ctrl.UpdateCustomerPlan);

/**
 * @swagger
 * /api/DevicePlanUpload/DeleteCustomerPlan:
 *   delete:
 *     summary: Soft-delete a customer device plan entry
 *     tags: [Device Plan]
 *     security:
 *       - bearerAuth: []
 *     parameters:
 *       - in: query
 *         name: id
 *         required: true
 *         schema:
 *           type: integer
 *         description: Customer plan ID (pk_plan_id)
 *         example: 10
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
router.delete("/DeleteCustomerPlan", ctrl.DeleteCustomerPlan);

/**
 * @swagger
 * /api/DevicePlanUpload/GetCustomerPlanById/{planId}:
 *   get:
 *     summary: Get a single customer device plan by ID
 *     tags: [Device Plan]
 *     security:
 *       - bearerAuth: []
 *     parameters:
 *       - in: path
 *         name: planId
 *         required: true
 *         schema:
 *           type: integer
 *         example: 10
 *     responses:
 *       200:
 *         description: Customer plan fetched successfully
 *       401:
 *         description: Unauthorized
 *       404:
 *         description: Customer plan not found
 *       500:
 *         description: Server error
 */
router.get("/GetCustomerPlanById/:planId", ctrl.GetCustomerPlanById);

export default router;
