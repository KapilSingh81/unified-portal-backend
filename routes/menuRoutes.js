import express from 'express';
import { Create, deleteMenu, List, update } from '../controller/menuController.js';
import { MyMenus } from '../controller/portelMenuContoller.js';
import Auth from '../middleware/auth.js';
import { attachUserContext } from '../middleware/portalAuth.js';
import { listQueryMenus, getMenuQueries } from '../controller/menuQueryReferenceController.js';

const menuRouter = express.Router();

menuRouter.get("/query-reference", Auth, attachUserContext, listQueryMenus);
menuRouter.get("/query-reference/:menuId", Auth, attachUserContext, getMenuQueries);

/**
 * @swagger
 * /api/menu/my-menus:
 *   get:
 *     summary: Get permitted menus for the logged-in user (optionally filtered by module_id)
 *     tags: [Menu]
 *     security:
 *       - bearerAuth: []
 *     parameters:
 *       - in: query
 *         name: module_id
 *         required: false
 *         schema:
 *           type: string
 *           format: uuid
 *     responses:
 *       200:
 *         description: Permitted menu tree
 */
menuRouter.get('/my-menus', Auth, MyMenus);

/**
 * @swagger
 * /api/menu/my-menus/{module_id}:
 *   get:
 *     summary: Get permitted menus for a specific module for the logged-in user
 *     tags: [Menu]
 *     security:
 *       - bearerAuth: []
 *     parameters:
 *       - in: path
 *         name: module_id
 *         required: true
 *         schema:
 *           type: string
 *           format: uuid
 *     responses:
 *       200:
 *         description: Permitted menu tree for the module
 *       400:
 *         description: Valid module id is required
 *       403:
 *         description: Payment required to use this module
 *       404:
 *         description: Role or module not found
 */
menuRouter.get('/my-menus/:module_id', Auth, MyMenus);

/**
 * @swagger
 * tags:
 *   name: Menu
 *   description: APIs for managing menus of a module
 */

/**
 * @swagger
 * /api/menu/create:
 *   post:
 *     summary: Create a menu
 *     tags: [Menu]
 *     requestBody:
 *       required: true
 *       content:
 *         application/json:
 *           schema:
 *             type: object
 *             required: [module_id, name]
 *             properties:
 *               module_id:
 *                 type: string
 *                 format: uuid
 *               name:
 *                 type: string
 *                 example: Visitor List
 *               url:
 *                 type: string
 *                 example: /visitors/list
 *               icon:
 *                 type: string
 *                 example: fa-users
 *               status:
 *                 type: boolean
 *     responses:
 *       201:
 *         description: Menu created successfully
 *       404:
 *         description: Module not found
 */
menuRouter.post('/create', Auth, Create);

/**
 * @swagger
 * /api/menu/list:
 *   get:
 *     summary: List of menus of active modules (each menu includes its icon)
 *     tags: [Menu]
 *     parameters:
 *       - $ref: '#/components/parameters/pageNo'
 *       - $ref: '#/components/parameters/pageSize'
 *       - $ref: '#/components/parameters/searchText'
 *       - in: query
 *         name: module_id
 *         schema:
 *           type: string
 *           format: uuid
 *     responses:
 *       200:
 *         description: List of menus
 */
menuRouter.get('/list', Auth, List);

/**
 * @swagger
 * /api/menu/update/{id}:
 *   put:
 *     summary: Update a menu
 *     tags: [Menu]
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
 *               name:
 *                 type: string
 *               url:
 *                 type: string
 *               icon:
 *                 type: string
 *                 example: fa-users
 *               status:
 *                 type: boolean
 *     responses:
 *       200:
 *         description: Menu updated successfully
 *       404:
 *         description: Menu not found
 */
menuRouter.put('/update/:id', Auth, update);

/**
 * @swagger
 * /api/menu/delete/{id}:
 *   delete:
 *     summary: Delete a menu (soft delete)
 *     tags: [Menu]
 *     parameters:
 *       - in: path
 *         name: id
 *         required: true
 *         schema:
 *           type: string
 *           format: uuid
 *     responses:
 *       200:
 *         description: Menu deleted successfully
 *       404:
 *         description: Menu not found
 */
menuRouter.delete('/delete/:id', Auth, deleteMenu);

export default menuRouter;