import { Router } from "express";
import { portalAuth } from "../../middleware/portalAuth.js";
import * as ctrl from "../../controller/masterController/routeGeoFenceController.js";

const router = Router();
router.use(...portalAuth);

/**
 * @swagger
 * tags:
 *   name: Route Geo Fence
 *   description: Registration > Add Geo Fence (polygon around a location)
 *
 * components:
 *   schemas:
 *     RouteGeoFenceInput:
 *       type: object
 *       required: [user_id, fk_location_id, geofence_name, corners]
 *       properties:
 *         user_id: { type: string, format: uuid }
 *         fk_location_id: { type: integer, description: "route_location_master.pk_location_id (Stop)" }
 *         geofence_name: { type: string, example: 09-Route Stop-Bhubaneswar Railway Station_UP }
 *         corners: { type: string, example: "20.2679 85.8401,20.2678 85.8438,20.2649 85.8433,20.2654 85.8395", description: "lat lon pairs separated by commas; ring is closed automatically" }
 *         latitude: { type: number, description: "Optional centre; polygon centroid is used when empty" }
 *         longitude: { type: number }
 *         radius: { type: integer, description: "Optional, metres" }
 *         is_active: { type: boolean, example: true }
 */

/**
 * @swagger
 * /api/RouteGeoFence/GetGeoFenceList:
 *   get:
 *     summary: Geo-fence grid of one customer
 *     tags: [Route Geo Fence]
 *     security: [{ bearerAuth: [] }]
 *     parameters:
 *       - { in: query, name: user_id, required: true, schema: { type: string, format: uuid } }
 *       - { in: query, name: searchText, schema: { type: string } }
 *       - { in: query, name: fk_location_id, schema: { type: integer } }
 *       - { in: query, name: is_active, schema: { type: boolean } }
 *       - { in: query, name: pageNumber, schema: { type: integer, default: 1 } }
 *       - { in: query, name: pageSize, schema: { type: integer, default: 25 } }
 *     responses: { 200: { description: Geo-fences fetched successfully } }
 */
router.get("/GetGeoFenceList", ctrl.GetGeoFenceList);

/**
 * @swagger
 * /api/RouteGeoFence/GetGeoFence:
 *   get:
 *     summary: One geo-fence
 *     tags: [Route Geo Fence]
 *     security: [{ bearerAuth: [] }]
 *     parameters:
 *       - { in: query, name: user_id, required: true, schema: { type: string, format: uuid } }
 *       - { in: query, name: pk_geofence_id, required: true, schema: { type: integer } }
 *     responses: { 200: { description: Geo-fence fetched successfully } }
 */
router.get("/GetGeoFence", ctrl.GetGeoFence);

/**
 * @swagger
 * /api/RouteGeoFence/AddGeoFence:
 *   post:
 *     summary: Add a geo-fence (also copies the polygon onto the location)
 *     tags: [Route Geo Fence]
 *     security: [{ bearerAuth: [] }]
 *     requestBody: { required: true, content: { application/json: { schema: { $ref: '#/components/schemas/RouteGeoFenceInput' } } } }
 *     responses: { 201: { description: Geo-fence added successfully }, 409: { description: Geo fence name already exists } }
 */
router.post("/AddGeoFence", ctrl.AddGeoFence);

/**
 * @swagger
 * /api/RouteGeoFence/UpdateGeoFence:
 *   post:
 *     summary: Update a geo-fence (send pk_geofence_id with the add fields)
 *     tags: [Route Geo Fence]
 *     security: [{ bearerAuth: [] }]
 *     requestBody:
 *       required: true
 *       content:
 *         application/json:
 *           schema:
 *             allOf:
 *               - $ref: '#/components/schemas/RouteGeoFenceInput'
 *               - { type: object, required: [pk_geofence_id], properties: { pk_geofence_id: { type: integer } } }
 *     responses: { 200: { description: Geo-fence updated successfully } }
 */
router.post("/UpdateGeoFence", ctrl.UpdateGeoFence);

/**
 * @swagger
 * /api/RouteGeoFence/DeleteGeoFence:
 *   post:
 *     summary: Soft-delete a geo-fence
 *     tags: [Route Geo Fence]
 *     security: [{ bearerAuth: [] }]
 *     requestBody:
 *       required: true
 *       content:
 *         application/json:
 *           schema: { type: object, required: [user_id, pk_geofence_id], properties: { user_id: { type: string, format: uuid }, pk_geofence_id: { type: integer } } }
 *     responses: { 200: { description: Geo-fence deleted successfully } }
 */
router.post("/DeleteGeoFence", ctrl.DeleteGeoFence);

export default router;
