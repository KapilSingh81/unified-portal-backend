import { Router } from "express";
import { portalAuth } from "../../middleware/portalAuth.js";
import * as ctrl from "../../controller/orderBillingController/shippingAddressController.js";

const router = Router();
router.use(...portalAuth);

/**
 * @swagger
 * tags:
 *   name: Shipping Address
 *   description: User shipping address management APIs
 */

/**
 * @swagger
 * /api/Shipping/GetShippingAddressList:
 *   post:
 *     summary: List saved shipping addresses for a user
 *     tags: [Shipping Address]
 *     security:
 *       - bearerAuth: []
 *     requestBody:
 *       required: false
 *       content:
 *         application/json:
 *           schema:
 *             type: object
 *             properties:
 *               user_id:
 *                 type: string
 *                 format: uuid
 *     responses:
 *       200:
 *         description: Shipping addresses fetched
 *       401:
 *         description: Unauthorized
 *       500:
 *         description: Internal server error
 */
router.post("/GetShippingAddressList", ctrl.GetShippingAddressList);

/**
 * @swagger
 * /api/Shipping/AddShippingAddress:
 *   post:
 *     summary: Create a new shipping address
 *     tags: [Shipping Address]
 *     security:
 *       - bearerAuth: []
 *     requestBody:
 *       required: true
 *       content:
 *         application/json:
 *           schema:
 *             type: object
 *             properties:
 *               user_id:
 *                 type: string
 *                 format: uuid
 *               OrgName:
 *                 type: string
 *               Address:
 *                 type: string
 *               pk_city_id:
 *                 type: integer
 *               pk_state_id:
 *                 type: integer
 *               PinCode:
 *                 type: string
 *               contact_person_name:
 *                 type: string
 *               contact_person_email:
 *                 type: string
 *                 format: email
 *               contact_person_mobile:
 *                 type: string
 *               isDefault:
 *                 type: boolean
 *     responses:
 *       201:
 *         description: Shipping address added
 *       401:
 *         description: Unauthorized
 *       409:
 *         description: Shipping address with this OrgName already exists
 *       500:
 *         description: Internal server error
 */
router.post("/AddShippingAddress", ctrl.AddShippingAddress);

/**
 * @swagger
 * /api/Shipping/UpdateShippingAddress:
 *   post:
 *     summary: Update an existing shipping address
 *     tags: [Shipping Address]
 *     security:
 *       - bearerAuth: []
 *     requestBody:
 *       required: true
 *       content:
 *         application/json:
 *           schema:
 *             type: object
 *             required: [ShipingId]
 *             properties:
 *               ShipingId:
 *                 type: integer
 *               user_id:
 *                 type: string
 *                 format: uuid
 *               OrgName:
 *                 type: string
 *               Address:
 *                 type: string
 *               pk_city_id:
 *                 type: integer
 *               pk_state_id:
 *                 type: integer
 *               PinCode:
 *                 type: string
 *               contact_person_name:
 *                 type: string
 *               contact_person_email:
 *                 type: string
 *                 format: email
 *               contact_person_mobile:
 *                 type: string
 *               isDefault:
 *                 type: boolean
 *     responses:
 *       200:
 *         description: Shipping address updated
 *       401:
 *         description: Unauthorized
 *       404:
 *         description: Shipping address not found
 *       409:
 *         description: Shipping address with this OrgName already exists
 *       500:
 *         description: Internal server error
 */
router.post("/UpdateShippingAddress", ctrl.UpdateShippingAddress);

/**
 * @swagger
 * /api/Shipping/DeleteShippingAddress:
 *   post:
 *     summary: Soft-delete a shipping address
 *     tags: [Shipping Address]
 *     security:
 *       - bearerAuth: []
 *     requestBody:
 *       required: true
 *       content:
 *         application/json:
 *           schema:
 *             type: object
 *             required: [ShipingId]
 *             properties:
 *               ShipingId:
 *                 type: integer
 *               user_id:
 *                 type: string
 *                 format: uuid
 *     responses:
 *       200:
 *         description: Shipping address deleted
 *       401:
 *         description: Unauthorized
 *       404:
 *         description: Shipping address not found
 *       500:
 *         description: Internal server error
 */
router.post("/DeleteShippingAddress", ctrl.DeleteShippingAddress);

export default router;
