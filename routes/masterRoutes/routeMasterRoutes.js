import { Router } from "express";
import { portalAuth } from "../../middleware/portalAuth.js";
import * as ctrl from "../../controller/masterController/routeMasterController.js";

const router = Router();
router.use(...portalAuth);

/**
 * @swagger
 * tags:
 *   - name: Route Master
 *     description: Registration > Route Master
 *   - name: Route Stop Mapping
 *     description: Registration > Mapping Route with Stops
 *
 * components:
 *   schemas:
 *     RouteMasterInput:
 *       type: object
 *       required: [user_id, route_no, route_name, route_group_no, origin, depot, destination, via, origin_to_depot, depot_to_origin, route_color, scheduled_km]
 *       properties:
 *         user_id: { type: string, format: uuid }
 *         route_no: { type: string, example: ROUTE-09 }
 *         route_name: { type: string, example: 09 (BBSR RAILWAY STATION-PATIA) }
 *         route_group_no: { type: string, example: "09" }
 *         origin: { type: string, example: BBSR RAILWAY STATION }
 *         depot: { type: string, example: CHANDRA SEKHARPUR }
 *         destination: { type: string, example: PATIA SQR }
 *         via: { type: string }
 *         origin_to_depot: { type: string }
 *         depot_to_origin: { type: string }
 *         route_color: { type: string, example: Teal }
 *         scheduled_km: { type: number, example: 203.5 }
 *         grade: { type: string }
 *         night_halt: { type: string }
 *         round_trip: { type: integer }
 *         is_active: { type: boolean, example: true }
 *     RouteWithStopsInput:
 *       type: object
 *       required: [user_id, route_no, route_name, scheduled_km, direction, stops]
 *       properties:
 *         user_id: { type: string, format: uuid }
 *         route_no: { type: string, example: ROUTE-25 }
 *         route_name: { type: string, example: 25 (DUMDUMA-RANGAMATIA) }
 *         scheduled_km: { type: number, example: 216.6 }
 *         direction: { type: string, enum: [BOTH, UP, DOWN], description: "BOTH also creates the reversed DOWN leg" }
 *         stops:
 *           type: array
 *           description: Stops in travel order (at least 2)
 *           items:
 *             type: object
 *             required: [fk_location_id]
 *             properties:
 *               fk_location_id: { type: integer }
 *               scheduled_km: { type: number, description: "Km from route start" }
 */

/**
 * @swagger
 * /api/RouteMaster/GetRouteList:
 *   get:
 *     summary: Route grid of one customer
 *     tags: [Route Master]
 *     security: [{ bearerAuth: [] }]
 *     parameters:
 *       - { in: query, name: user_id, required: true, schema: { type: string, format: uuid } }
 *       - { in: query, name: searchText, schema: { type: string } }
 *       - { in: query, name: is_active, schema: { type: boolean } }
 *       - { in: query, name: pageNumber, schema: { type: integer, default: 1 } }
 *       - { in: query, name: pageSize, schema: { type: integer, default: 25 } }
 *     responses: { 200: { description: Routes fetched successfully } }
 */
router.get("/GetRouteList", ctrl.GetRouteList);

/**
 * @swagger
 * /api/RouteMaster/GetRouteDDList:
 *   get:
 *     summary: Route dropdown (id, no, name, colour)
 *     tags: [Route Master]
 *     security: [{ bearerAuth: [] }]
 *     parameters:
 *       - { in: query, name: user_id, required: true, schema: { type: string, format: uuid } }
 *     responses: { 200: { description: Routes fetched successfully } }
 */
router.get("/GetRouteDDList", ctrl.GetRouteDDList);

/**
 * @swagger
 * /api/RouteMaster/GetRoute:
 *   get:
 *     summary: One route (master fields)
 *     tags: [Route Master]
 *     security: [{ bearerAuth: [] }]
 *     parameters:
 *       - { in: query, name: user_id, required: true, schema: { type: string, format: uuid } }
 *       - { in: query, name: pk_route_id, required: true, schema: { type: integer } }
 *     responses: { 200: { description: Route fetched successfully } }
 */
router.get("/GetRoute", ctrl.GetRoute);

/**
 * @swagger
 * /api/RouteMaster/AddRoute:
 *   post:
 *     summary: Add a route (Route Master screen)
 *     tags: [Route Master]
 *     security: [{ bearerAuth: [] }]
 *     requestBody: { required: true, content: { application/json: { schema: { $ref: '#/components/schemas/RouteMasterInput' } } } }
 *     responses: { 201: { description: Route added successfully }, 409: { description: Route number already exists } }
 */
router.post("/AddRoute", ctrl.AddRoute);

/**
 * @swagger
 * /api/RouteMaster/UpdateRoute:
 *   post:
 *     summary: Update a route (send pk_route_id with the add fields)
 *     tags: [Route Master]
 *     security: [{ bearerAuth: [] }]
 *     requestBody:
 *       required: true
 *       content:
 *         application/json:
 *           schema:
 *             allOf:
 *               - $ref: '#/components/schemas/RouteMasterInput'
 *               - { type: object, required: [pk_route_id], properties: { pk_route_id: { type: integer } } }
 *     responses: { 200: { description: Route updated successfully } }
 */
router.post("/UpdateRoute", ctrl.UpdateRoute);

/**
 * @swagger
 * /api/RouteMaster/DeleteRoute:
 *   post:
 *     summary: Soft-delete a route and its route fence
 *     tags: [Route Master]
 *     security: [{ bearerAuth: [] }]
 *     requestBody:
 *       required: true
 *       content:
 *         application/json:
 *           schema: { type: object, required: [user_id, pk_route_id], properties: { user_id: { type: string, format: uuid }, pk_route_id: { type: integer } } }
 *     responses: { 200: { description: Route deleted successfully } }
 */
router.post("/DeleteRoute", ctrl.DeleteRoute);

/**
 * @swagger
 * /api/RouteMaster/CreateRouteWithStops:
 *   post:
 *     summary: Create a route with its stop sequence (Mapping Route with Stops)
 *     tags: [Route Stop Mapping]
 *     security: [{ bearerAuth: [] }]
 *     requestBody: { required: true, content: { application/json: { schema: { $ref: '#/components/schemas/RouteWithStopsInput' } } } }
 *     responses: { 201: { description: Route created successfully }, 409: { description: Route number already exists } }
 */
router.post("/CreateRouteWithStops", ctrl.CreateRouteWithStops);

/**
 * @swagger
 * /api/RouteMaster/UpdateRouteWithStops:
 *   post:
 *     summary: Update route header and replace its stop sequence
 *     tags: [Route Stop Mapping]
 *     security: [{ bearerAuth: [] }]
 *     requestBody:
 *       required: true
 *       content:
 *         application/json:
 *           schema:
 *             allOf:
 *               - $ref: '#/components/schemas/RouteWithStopsInput'
 *               - { type: object, required: [pk_route_id], properties: { pk_route_id: { type: integer } } }
 *     responses: { 200: { description: Route updated successfully } }
 */
router.post("/UpdateRouteWithStops", ctrl.UpdateRouteWithStops);

/**
 * @swagger
 * /api/RouteMaster/GetRouteForEdit:
 *   get:
 *     summary: Route header + stops as entered (for the edit form)
 *     tags: [Route Stop Mapping]
 *     security: [{ bearerAuth: [] }]
 *     parameters:
 *       - { in: query, name: user_id, required: true, schema: { type: string, format: uuid } }
 *       - { in: query, name: pk_route_id, required: true, schema: { type: integer } }
 *     responses: { 200: { description: Route fetched successfully } }
 */
router.get("/GetRouteForEdit", ctrl.GetRouteForEdit);

/**
 * @swagger
 * /api/RouteMaster/GetRouteStops:
 *   get:
 *     summary: Stops of one direction with distance between stops and total km
 *     tags: [Route Stop Mapping]
 *     security: [{ bearerAuth: [] }]
 *     parameters:
 *       - { in: query, name: user_id, required: true, schema: { type: string, format: uuid } }
 *       - { in: query, name: pk_route_id, required: true, schema: { type: integer } }
 *       - { in: query, name: direction_sn, schema: { type: integer, enum: [1, 2], default: 1 }, description: "1 = UP, 2 = DOWN" }
 *     responses: { 200: { description: Route stops fetched successfully } }
 */
router.get("/GetRouteStops", ctrl.GetRouteStops);

/**
 * @swagger
 * /api/RouteMaster/GetRoutesWithStops:
 *   get:
 *     summary: All active routes of a customer with their UP stops (map view)
 *     tags: [Route Stop Mapping]
 *     security: [{ bearerAuth: [] }]
 *     parameters:
 *       - { in: query, name: user_id, required: true, schema: { type: string, format: uuid } }
 *     responses: { 200: { description: Routes fetched successfully } }
 */
router.get("/GetRoutesWithStops", ctrl.GetRoutesWithStops);

export default router;
