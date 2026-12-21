import { Router } from "express";
import { portalAuth } from "../../middleware/portalAuth.js";
import * as ctrl from "../../controller/masterController/routeFencingController.js";

const router = Router();
router.use(...portalAuth);

/**
 * @swagger
 * tags:
 *   name: Route Fencing
 *   description: Registration > Route Fencing (polyline corridor along a route)
 *
 * components:
 *   schemas:
 *     RouteFenceInput:
 *       type: object
 *       required: [user_id, fk_route_id, fencing_data]
 *       properties:
 *         user_id: { type: string, format: uuid }
 *         fk_route_id: { type: integer, description: "RouteMaster/GetRouteDDList" }
 *         fence_name: { type: string }
 *         fencing_data: { type: string, example: "20.3256 85.8415,20.3220 85.8453,20.3192 85.8461", description: "lat lon pairs separated by commas" }
 *         is_active: { type: boolean, example: true }
 */

/**
 * @swagger
 * /api/RouteFencing/GetRouteFenceList:
 *   get:
 *     summary: Route fence grid (Route No., Route Name, Route Color, Fencing Data)
 *     tags: [Route Fencing]
 *     security: [{ bearerAuth: [] }]
 *     parameters:
 *       - { in: query, name: user_id, required: true, schema: { type: string, format: uuid } }
 *       - { in: query, name: fk_route_id, schema: { type: integer } }
 *       - { in: query, name: searchText, schema: { type: string } }
 *       - { in: query, name: is_active, schema: { type: boolean } }
 *       - { in: query, name: pageNumber, schema: { type: integer, default: 1 } }
 *       - { in: query, name: pageSize, schema: { type: integer, default: 25 } }
 *     responses: { 200: { description: Route fences fetched successfully } }
 */
router.get("/GetRouteFenceList", ctrl.GetRouteFenceList);

/**
 * @swagger
 * /api/RouteFencing/GetRouteFence:
 *   get:
 *     summary: One route fence
 *     tags: [Route Fencing]
 *     security: [{ bearerAuth: [] }]
 *     parameters:
 *       - { in: query, name: user_id, required: true, schema: { type: string, format: uuid } }
 *       - { in: query, name: pk_route_fence_id, required: true, schema: { type: integer } }
 *     responses: { 200: { description: Route fence fetched successfully } }
 */
router.get("/GetRouteFence", ctrl.GetRouteFence);

/**
 * @swagger
 * /api/RouteFencing/AddRouteFence:
 *   post:
 *     summary: Create the fence of a route (one live fence per route)
 *     tags: [Route Fencing]
 *     security: [{ bearerAuth: [] }]
 *     requestBody: { required: true, content: { application/json: { schema: { $ref: '#/components/schemas/RouteFenceInput' } } } }
 *     responses: { 201: { description: Route fencing created successfully }, 409: { description: Route already has a fence } }
 */
router.post("/AddRouteFence", ctrl.AddRouteFence);

/**
 * @swagger
 * /api/RouteFencing/UpdateRouteFence:
 *   post:
 *     summary: Update a route fence (send pk_route_fence_id with the add fields)
 *     tags: [Route Fencing]
 *     security: [{ bearerAuth: [] }]
 *     requestBody:
 *       required: true
 *       content:
 *         application/json:
 *           schema:
 *             allOf:
 *               - $ref: '#/components/schemas/RouteFenceInput'
 *               - { type: object, required: [pk_route_fence_id], properties: { pk_route_fence_id: { type: integer } } }
 *     responses: { 200: { description: Route fencing updated successfully } }
 */
router.post("/UpdateRouteFence", ctrl.UpdateRouteFence);

/**
 * @swagger
 * /api/RouteFencing/DeleteRouteFence:
 *   post:
 *     summary: Soft-delete a route fence
 *     tags: [Route Fencing]
 *     security: [{ bearerAuth: [] }]
 *     requestBody:
 *       required: true
 *       content:
 *         application/json:
 *           schema: { type: object, required: [user_id, pk_route_fence_id], properties: { user_id: { type: string, format: uuid }, pk_route_fence_id: { type: integer } } }
 *     responses: { 200: { description: Route fencing deleted successfully } }
 */
router.post("/DeleteRouteFence", ctrl.DeleteRouteFence);

export default router;
