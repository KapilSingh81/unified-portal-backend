import { Router } from "express";
import { portalAuth } from "../../middleware/portalAuth.js";
import * as ctrl from "../../controller/planController/customerServiceAccessController.js";

const router = Router();
router.use(...portalAuth);

/**
 * @swagger
 * tags:
 *   name: Customer Service Access
 *   description: Customer service category and SIM profile access mapping APIs
 */

/**
 * @swagger
 * /api/CustomerService/CreateCustomerServiceAccess/{customerId}/{serviceId}/{profileId}:
 *   get:
 *     summary: Grant a customer access to a service category and SIM profile
 *     tags: [Customer Service Access]
 *     security:
 *       - bearerAuth: []
 *     parameters:
 *       - in: path
 *         name: customerId
 *         required: true
 *         schema:
 *           type: string
 *           format: uuid
 *         example: 3f2b8c1e-9a4d-4e6b-8f21-7c5d0a1b2e34
 *       - in: path
 *         name: serviceId
 *         required: true
 *         schema:
 *           type: integer
 *         description: Plan category (service) ID
 *         example: 1
 *       - in: path
 *         name: profileId
 *         required: true
 *         schema:
 *           type: integer
 *         description: SIM profile ID
 *         example: 1
 *     responses:
 *       201:
 *         description: User service access granted
 *       400:
 *         description: Invalid IDs or access already exists
 *       401:
 *         description: Unauthorized
 *       403:
 *         description: Access denied for cross-company user
 *       404:
 *         description: User, service category, or SIM profile not found
 *       500:
 *         description: Server error
 */
router.get("/CreateCustomerServiceAccess/:customerId/:serviceId/:profileId", ctrl.CreateCustomerServiceAccess);

/**
 * @swagger
 * /api/CustomerService/DeleteCustomerServiceAccess/{customerId}/{serviceId}/{profileId}:
 *   get:
 *     summary: Revoke a customer service access mapping
 *     tags: [Customer Service Access]
 *     security:
 *       - bearerAuth: []
 *     parameters:
 *       - in: path
 *         name: customerId
 *         required: true
 *         schema:
 *           type: string
 *           format: uuid
 *         example: 3f2b8c1e-9a4d-4e6b-8f21-7c5d0a1b2e34
 *       - in: path
 *         name: serviceId
 *         required: true
 *         schema:
 *           type: integer
 *         example: 1
 *       - in: path
 *         name: profileId
 *         required: true
 *         schema:
 *           type: integer
 *         example: 1
 *     responses:
 *       200:
 *         description: User service access removed
 *       401:
 *         description: Unauthorized
 *       404:
 *         description: User service mapping not found
 *       500:
 *         description: Server error
 */
router.get("/DeleteCustomerServiceAccess/:customerId/:serviceId/:profileId", ctrl.DeleteCustomerServiceAccess);

/**
 * @swagger
 * /api/CustomerService/CustomerServiceAccessList/{customerId}:
 *   get:
 *     summary: List all service access mappings for a customer
 *     tags: [Customer Service Access]
 *     security:
 *       - bearerAuth: []
 *     parameters:
 *       - in: path
 *         name: customerId
 *         required: true
 *         schema:
 *           type: string
 *           format: uuid
 *         example: 3f2b8c1e-9a4d-4e6b-8f21-7c5d0a1b2e34
 *     responses:
 *       200:
 *         description: Customer service access fetched successfully
 *       401:
 *         description: Unauthorized
 *       500:
 *         description: Server error
 */
router.get("/CustomerServiceAccessList/:customerId", ctrl.CustomerServiceAccessList);

export default router;
