import express from 'express';
import { AssignableRoles, Create, deleteUser, GetById, List, update } from '../controller/userController.js';
import Auth from '../middleware/auth.js';

const userRouter = express.Router();

/**
 * @swagger
 * tags:
 *   name: User
 *   description: User master APIs
 */

/**
 * @swagger
 * /api/user/create:
 *   post:
 *     summary: Create a user
 *     description: >
 *       Admin can always create users. A non-admin can create users only if
 *       is_subchild_create is true for them; a Dealer or Reseller always can. The new user's parentId is always
 *       the logged-in creator. Admin creates Manufacturers; a Manufacturer creates Staff,
 *       Dealer, Reseller and Customer; a Dealer or Reseller creates Customers,
 *       or the same roles as a Manufacturer when is_subchild_create is true for them.
 *       A non-admin creates users only inside their own company.
 *     tags: [User]
 *     security:
 *       - bearerAuth: []
 *     requestBody:
 *       required: true
 *       content:
 *         application/json:
 *           schema:
 *             type: object
 *             required: [company_id, role_id, user_name, password, firstName, email]
 *             properties:
 *               company_id:
 *                 type: string
 *                 format: uuid
 *               role_id:
 *                 type: string
 *                 format: uuid
 *               user_name:
 *                 type: string
 *                 example: testuser
 *               password:
 *                 type: string
 *                 minLength: 6
 *                 example: Test@123
 *               firstName:
 *                 type: string
 *                 example: Test
 *               lastName:
 *                 type: string
 *                 example: User
 *               email:
 *                 type: string
 *                 format: email
 *                 example: testuser@example.com
 *               contact:
 *                 type: string
 *                 example: "9000000000"
 *               status:
 *                 type: boolean
 *                 default: true
 *               is_subchild_create:
 *                 type: boolean
 *                 default: false
 *                 description: >
 *                   If true, the new user can create their own sub-users.
 *                   Dealer and Reseller: false = only customers, true = every role a Manufacturer can create.
 *               profile:
 *                 type: object
 *                 description: >
 *                   Company details, saved in user_profile. Required fields depend on the role type:
 *                   Manufacturer needs org_name, gst_no, pan_no, address, state, city and pincode;
 *                   Dealer and Reseller the same with optional GST/PAN; all optional for Customer, Staff and Installer.
 *                   Aadhaar and the other personal details are optional for every type.
 *                 properties:
 *                   org_name: { type: string }
 *                   gst_no: { type: string, example: 27ABCDE1234F1Z5 }
 *                   pan_no: { type: string, example: ABCDE1234F }
 *                   address: { type: string }
 *                   pk_state_id: { type: integer }
 *                   pk_city_id: { type: integer }
 *                   pin_code: { type: string, example: "400001" }
 *                   aadhaar_no: { type: string, example: "234567890123" }
 *                   date_of_birth: { type: string, format: date }
 *                   gender: { type: string, enum: [Male, Female, Other] }
 *                   father_name: { type: string }
 *                   alternate_mobile: { type: string }
 *                   logo: { type: string, description: "Base64 PNG/JPG, max 2 MB (Manufacturer only)" }
 *     responses:
 *       201:
 *         description: User created successfully
 *       400:
 *         description: Validation error, user name already exists or email already exists
 *       403:
 *         description: Not allowed to create users, wrong company, or a role the creator cannot assign
 *       404:
 *         description: Creator, company or role not found
 */
userRouter.post('/create', Auth, Create);

/**
 * @swagger
 * /api/user/list:
 *   get:
 *     summary: Get users (filter by company_id, role_id and/or parent_id)
 *     description: >
 *       Admin sees all users. A non-admin sees only their own sub-users (children, grandchildren and so on).
 *       A manufacturer sees itself (is_self = true) and every user it created; send parent_id for the users of a sub-user.
 *       A dealer or reseller sees itself (is_self = true) and its sub-users.
 *       Each user includes parentName and childCount (number of direct sub-users).
 *       Use parent_id to list the direct sub-users of a user, or add deep=true for all nested descendants.
 *     tags: [User]
 *     security:
 *       - bearerAuth: []
 *     parameters:
 *       - $ref: '#/components/parameters/pageNo'
 *       - $ref: '#/components/parameters/pageSize'
 *       - $ref: '#/components/parameters/searchText'
 *       - in: query
 *         name: company_id
 *         schema:
 *           type: string
 *           format: uuid
 *       - in: query
 *         name: parent_id
 *         schema:
 *           type: string
 *           format: uuid
 *         description: Return only the direct sub-users of this user.
 *       - in: query
 *         name: deep
 *         schema:
 *           type: boolean
 *           default: false
 *         description: Used with parent_id. If true, returns all nested descendants instead of direct children only.
 *     responses:
 *       200:
 *         description: List of users with role, company, parentName and childCount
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
 *                       user_name:
 *                         type: string
 *                         example: rahul01
 *                       first_name:
 *                         type: string
 *                         example: Rahul
 *                       last_name:
 *                         type: string
 *                         example: Sharma
 *                       email:
 *                         type: string
 *                         example: rahul@example.com
 *                       status:
 *                         type: boolean
 *                       parentId:
 *                         type: string
 *                         format: uuid
 *                         nullable: true
 *                       parentName:
 *                         type: string
 *                         nullable: true
 *                         example: Amit Verma
 *                       childCount:
 *                         type: integer
 *                         example: 3
 *                       role:
 *                         type: object
 *                         properties:
 *                           id:
 *                             type: string
 *                             format: uuid
 *                           name:
 *                             type: string
 *                       company:
 *                         type: object
 *                         properties:
 *                           id:
 *                             type: string
 *                             format: uuid
 *                           name:
 *                             type: string
 *       400:
 *         description: Invalid company id, role id or parent id
 *       404:
 *         description: User not found
 */
userRouter.get('/list', Auth, List);

/**
 * @swagger
 * /api/user/assignable-roles:
 *   get:
 *     summary: Roles the logged-in user can give to a new user
 *     description: >
 *       Each role has a type (MANUFACTURER, STAFF, DEALER, RESELLER, CUSTOMER) that decides the form fields.
 *       "missing" lists allowed types that have no active role in the company yet.
 *     tags: [User]
 *     security:
 *       - bearerAuth: []
 *     parameters:
 *       - in: query
 *         name: company_id
 *         schema:
 *           type: string
 *           format: uuid
 *         description: Required for admin; others always get their own company.
 *     responses:
 *       200:
 *         description: Roles and missing types
 *       400:
 *         description: Valid company id is required
 */
userRouter.get('/assignable-roles', Auth, AssignableRoles);

/**
 * @swagger
 * /api/user/{id}:
 *   get:
 *     summary: Get a single user
 *     description: Allowed for admin, for the user themselves, or for a user in their parent chain.
 *     tags: [User]
 *     security:
 *       - bearerAuth: []
 *     parameters:
 *       - in: path
 *         name: id
 *         required: true
 *         schema:
 *           type: string
 *           format: uuid
 *     responses:
 *       200:
 *         description: User details
 *       400:
 *         description: Valid user id is required
 *       403:
 *         description: Access denied
 *       404:
 *         description: User not found
 */
userRouter.get('/:id', Auth, GetById);

/**
 * @swagger
 * /api/user/update/{id}:
 *   put:
 *     summary: Update a user (send only the fields to change)
 *     description: >
 *       Admin can update any user. A non-admin can update only users in their own
 *       sub-tree. A new role must be one the logged-in user can create. Changing the role removes the
 *       user's user-level permission overrides, so the new role's permissions apply.
 *       is_subchild_create can be changed only by admin or by the user's direct
 *       parent (who must have the permission themselves).
 *     tags: [User]
 *     security:
 *       - bearerAuth: []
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
 *             properties:
 *               user_name:
 *                 type: string
 *               role_id:
 *                 type: string
 *                 format: uuid
 *               password:
 *                 type: string
 *                 minLength: 6
 *               firstName:
 *                 type: string
 *               lastName:
 *                 type: string
 *               email:
 *                 type: string
 *                 format: email
 *               contact:
 *                 type: string
 *               status:
 *                 type: boolean
 *               is_subchild_create:
 *                 type: boolean
 *               profile:
 *                 type: object
 *                 description: >
 *                   Company details, saved in user_profile. Required fields depend on the role type:
 *                   Manufacturer needs org_name, gst_no, pan_no, address, state, city and pincode;
 *                   Dealer and Reseller the same with optional GST/PAN; all optional for Customer, Staff and Installer.
 *                   Aadhaar and the other personal details are optional for every type.
 *                 properties:
 *                   org_name: { type: string }
 *                   gst_no: { type: string, example: 27ABCDE1234F1Z5 }
 *                   pan_no: { type: string, example: ABCDE1234F }
 *                   address: { type: string }
 *                   pk_state_id: { type: integer }
 *                   pk_city_id: { type: integer }
 *                   pin_code: { type: string, example: "400001" }
 *                   aadhaar_no: { type: string, example: "234567890123" }
 *                   date_of_birth: { type: string, format: date }
 *                   gender: { type: string, enum: [Male, Female, Other] }
 *                   father_name: { type: string }
 *                   alternate_mobile: { type: string }
 *                   logo: { type: string, description: "Base64 PNG/JPG, max 2 MB (Manufacturer only)" }
 *     responses:
 *       200:
 *         description: User updated successfully
 *       400:
 *         description: Validation error, user name already exists or email already exists
 *       403:
 *         description: Access denied, or not allowed to change role or is_subchild_create
 *       404:
 *         description: User or role not found
 */
userRouter.put('/update/:id', Auth, update);

/**
 * @swagger
 * /api/user/delete/{id}:
 *   delete:
 *     summary: Delete a user (soft delete)
 *     description: >
 *       Admin can delete any user. A non-admin can delete only users in their own sub-tree.
 *       The user's direct children are moved to the deleted user's parent, and their
 *       parent/child links and permission overrides are removed.
 *     tags: [User]
 *     security:
 *       - bearerAuth: []
 *     parameters:
 *       - in: path
 *         name: id
 *         required: true
 *         schema:
 *           type: string
 *           format: uuid
 *     responses:
 *       200:
 *         description: User deleted successfully
 *       400:
 *         description: Valid user id is required, or trying to delete yourself
 *       403:
 *         description: Access denied
 *       404:
 *         description: User not found
 */
userRouter.delete('/delete/:id', Auth, deleteUser);

export default userRouter;