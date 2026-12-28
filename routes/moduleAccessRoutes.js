import express from 'express';
import Auth from '../middleware/auth.js';
import { List, Save } from '../controller/moduleAccessController.js';

const moduleAccessRouter = express.Router();

/**
 * @swagger
 * /api/module-access:
 *   get:
 *     summary: Modules the logged-in manufacturer bought (or a dealer, distributor, reseller was given), and who has each of them
 *     tags: [ModuleAccess]
 *     security:
 *       - bearerAuth: []
 *     responses:
 *       200:
 *         description: modules, roles and users with access none, view, full or custom (users also role)
 *       403:
 *         description: Not a manufacturer, dealer, distributor or reseller
 */
moduleAccessRouter.get('/', Auth, List);

/**
 * @swagger
 * /api/module-access/save:
 *   post:
 *     summary: Give one module to a role or a user, or take it back (dealers - only to their own customers)
 *     tags: [ModuleAccess]
 *     security:
 *       - bearerAuth: []
 *     requestBody:
 *       required: true
 *       content:
 *         application/json:
 *           schema:
 *             type: object
 *             required: [target, id, module_id, access]
 *             properties:
 *               target: { type: string, enum: [role, user] }
 *               id: { type: string, format: uuid, description: Role id or user id }
 *               module_id: { type: string, format: uuid }
 *               access: { type: string, enum: [none, view, full, role], description: "role (users only) = follow the role again" }
 *     responses:
 *       200:
 *         description: Saved
 *       403:
 *         description: Not a manufacturer, or no running subscription of the module
 *       404:
 *         description: Role or user is not under the manufacturer
 */
moduleAccessRouter.post('/save', Auth, Save);

export default moduleAccessRouter;
