import express from "express";
import Auth from "../middleware/auth.js";
import { companyDDList, roleDDList, moduleDDList, userDDList, customerDeviceDDLList, parentDDLList, childDDLList } from "../controller/commonController.js";

const commonRouter = express.Router();

/**
 * @swagger
 * tags:
 *   name: Common
 *   description: Common APIs
 */

/**
 * @swagger
 * /api/common/companyDDList:
 *   get:
 *     summary: Company dropdown list (id and name only)
 *     tags: [Common]
 *     security:
 *       - bearerAuth: []
 *     responses:
 *       200:
 *         description: List of active companies
 */
commonRouter.get("/companyDDList", Auth, companyDDList);

/**
 * @swagger
 * /api/common/roleDDList/{company_id}:
 *   get:
 *     summary: Role dropdown list for a company (id and name only)
 *     tags: [Common]
 *     security:
 *       - bearerAuth: []
 *     parameters:
 *       - in: path
 *         name: company_id
 *         required: true
 *         schema:
 *           type: string
 *           format: uuid
 *         description: Company id
 *     responses:
 *       200:
 *         description: List of active roles of the company
 *       400:
 *         description: Invalid company id
 */
commonRouter.get("/roleDDList/:company_id", Auth, roleDDList);

/**
 * @swagger
 * /api/common/moduleDDList:
 *   get:
 *     summary: Active module dropdown list (id and name only), the same modules as on the dashboard
 *     tags: [Common]
 *     security:
 *       - bearerAuth: []
 *     responses:
 *       200:
 *         description: List of active modules
 */
commonRouter.get("/moduleDDList", Auth, moduleDDList);

/**
 * @swagger
 * /api/common/userDDList/{company_id}:
 *   get:
 *     summary: User dropdown list for a company (id, name, role_id and role_name)
 *     tags: [Common]
 *     security:
 *       - bearerAuth: []
 *     parameters:
 *       - in: path
 *         name: company_id
 *         required: true
 *         schema:
 *           type: string
 *           format: uuid
 *         description: Company id
 *       - in: query
 *         name: scope
 *         schema:
 *           type: string
 *           enum: [all, work, fitment]
 *         description: A manufacturer gets only its internal Staff; "all" returns every direct child user; "work" gives Staff the resellers and customers of its manufacturer, "fitment" does the same for a Technician
 *     responses:
 *       200:
 *         description: List of active users of the company
 *         content:
 *           application/json:
 *             schema:
 *               type: object
 *               properties:
 *                 success:
 *                   type: boolean
 *                   example: true
 *                 message:
 *                   type: string
 *                   example: Success
 *                 data:
 *                   type: array
 *                   items:
 *                     type: object
 *                     properties:
 *                       id:
 *                         type: string
 *                         format: uuid
 *                       name:
 *                         type: string
 *                         example: Rahul Sharma
 *                       role_id:
 *                         type: string
 *                         format: uuid
 *                       role_name:
 *                         type: string
 *                         example: Dealer
 *       400:
 *         description: Invalid company id
 *       403:
 *         description: Access denied
 */
commonRouter.get("/userDDList/:company_id", Auth, userDDList);

/**
 * @swagger
 * /api/common/customerDeviceDDLList:
 *   get:
 *     summary: Customer device dropdown list (id and vehicle_no). Admin must pass user_id, normal user gets own devices.
 *     tags: [Common]
 *     security:
 *       - bearerAuth: []
 *     parameters:
 *       - in: query
 *         name: user_id
 *         required: false
 *         schema:
 *           type: string
 *           format: uuid
 *         description: Required for admin (selected user). Ignored for normal users.
 *     responses:
 *       200:
 *         description: List of devices
 *         content:
 *           application/json:
 *             schema:
 *               type: object
 *               properties:
 *                 success:
 *                   type: boolean
 *                   example: true
 *                 message:
 *                   type: string
 *                   example: Success
 *                 data:
 *                   type: array
 *                   items:
 *                     type: object
 *                     properties:
 *                       id:
 *                         type: string
 *                         format: uuid
 *                       vehicle_no:
 *                         type: string
 *                         example: GJ01AB1234
 *       403:
 *         description: Access denied
 */
commonRouter.get("/customerDeviceDDLList", Auth, customerDeviceDDLList);

/**
 * @swagger
 * /api/common/parentDDLList:
 *   get:
 *     summary: Parent user dropdown list (users who have at least one sub-user). Optional company filter.
 *     tags: [Common]
 *     security:
 *       - bearerAuth: []
 *     parameters:
 *       - in: query
 *         name: company_id
 *         required: false
 *         schema:
 *           type: string
 *           format: uuid
 *         description: Company id. If passed, only parents of that company's users are returned.
 *     responses:
 *       200:
 *         description: List of parent users
 *         content:
 *           application/json:
 *             schema:
 *               type: object
 *               properties:
 *                 success:
 *                   type: boolean
 *                   example: true
 *                 message:
 *                   type: string
 *                   example: Success
 *                 data:
 *                   type: array
 *                   items:
 *                     type: object
 *                     properties:
 *                       id:
 *                         type: string
 *                         format: uuid
 *                       name:
 *                         type: string
 *                         example: Rahul Sharma
 *                       user_name:
 *                         type: string
 *                         example: rahul01
 *                       role_name:
 *                         type: string
 *                         example: Dealer
 *       400:
 *         description: Invalid company id
 */
commonRouter.get("/parentDDLList", Auth, parentDDLList);

/**
 * @swagger
 * /api/common/childDDLList:
 *   get:
 *     summary: Direct sub-users of the logged-in user (empty if the user has no one under them)
 *     tags: [Common]
 *     security:
 *       - bearerAuth: []
 *     responses:
 *       200:
 *         description: List of child users (id, name, user_name, role_name)
 */
commonRouter.get("/childDDLList", Auth, childDDLList);

export default commonRouter;