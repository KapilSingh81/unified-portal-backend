import express from 'express';
import { Create, deleteRole, List, update } from '../controller/roleController.js';
import Auth from '../middleware/auth.js';

const roleRouter = express.Router();

/**
 * @swagger
 * tags:
 *   name: Role
 *   description: Role master APIs (company wise)
 */

/**
 * @swagger
 * /api/role/create:
 *   post:
 *     summary: Create a role (admin only)
 *     tags: [Role]
 *     requestBody:
 *       required: true
 *       content:
 *         application/json:
 *           schema:
 *             type: object
 *             required: [company_id, name]
 *             properties:
 *               company_id:
 *                 type: string
 *                 format: uuid
 *               name:
 *                 type: string
 *                 example: Admin
 *               user_category:
 *                 type: string
 *                 nullable: true
 *                 enum: [INTERNAL, EXTERNAL]
 *                 description: Optional
 *               status:
 *                 type: boolean
 *                 example: true
 *     responses:
 *       201:
 *         description: Role created successfully
 *       400:
 *         description: Validation error or role already exists
 *       404:
 *         description: Company not found
 */
roleRouter.post('/create', Auth, Create);

/**
 * @swagger
 * /api/role/list:
 *   get:
 *     summary: Get roles (optionally of one company)
 *     tags: [Role]
 *     parameters:
 *       - $ref: '#/components/parameters/pageNo'
 *       - $ref: '#/components/parameters/pageSize'
 *       - $ref: '#/components/parameters/searchText'
 *       - in: query
 *         name: company_id
 *         schema:
 *           type: string
 *           format: uuid
 *     responses:
 *       200:
 *         description: List of roles
 */
roleRouter.get('/list', Auth, List);

/**
 * @swagger
 * /api/role/update/{id}:
 *   put:
 *     summary: Update a role (admin only)
 *     tags: [Role]
 *     parameters:
 *       - in: path
 *         name: id
 *         required: true
 *         schema:
 *           type: string
 *           format: uuid
 *     requestBody:
 *       required: true
 *       content:
 *         application/json:
 *           schema:
 *             type: object
 *             required: [name]
 *             properties:
 *               company_id:
 *                 type: string
 *                 format: uuid
 *                 description: Optional; can change only while no user has this role
 *               name:
 *                 type: string
 *                 example: Manager
 *               user_category:
 *                 type: string
 *                 nullable: true
 *                 enum: [INTERNAL, EXTERNAL]
 *                 description: Optional; not sent = unchanged, null = cleared
 *               status:
 *                 type: boolean
 *     responses:
 *       200:
 *         description: Role updated successfully
 *       404:
 *         description: Role not found
 */
roleRouter.put('/update/:id', Auth, update);

/**
 * @swagger
 * /api/role/delete/{id}:
 *   delete:
 *     summary: Delete a role (admin only, soft delete). Blocked if users are still assigned.
 *     tags: [Role]
 *     parameters:
 *       - in: path
 *         name: id
 *         required: true
 *         schema:
 *           type: string
 *           format: uuid
 *     responses:
 *       200:
 *         description: Role deleted successfully
 *       409:
 *         description: Role is assigned to users
 */
roleRouter.delete('/delete/:id', Auth, deleteRole);

export default roleRouter;
