import { Router } from "express";
import { portalAuth } from "../../middleware/portalAuth.js";
import * as ctrl from "../../controller/masterController/routeLocationController.js";

const router = Router();
router.use(...portalAuth);

/**
 * @swagger
 * tags:
 *   name: Route Location
 *   description: Registration > Add Location (bus stops, depots, custom points)
 *
 * components:
 *   schemas:
 *     RouteLocationInput:
 *       type: object
 *       required: [user_id, location_name, latitude, longitude, fk_stop_type_id]
 *       properties:
 *         user_id: { type: string, format: uuid, description: "Customer the location belongs to" }
 *         location_name: { type: string, example: ACHARYA VIHAR SQUARE }
 *         location_name_alt: { type: string }
 *         location_no: { type: string }
 *         latitude: { type: number, example: 20.29702 }
 *         longitude: { type: number, example: 85.83334 }
 *         fk_stop_type_id: { type: integer, example: 5, description: "RouteLocation/GetStopTypeList" }
 *         fk_state_id: { type: integer }
 *         fk_district_id: { type: integer }
 *         is_google_point: { type: boolean, example: false }
 *         capture_address: { type: string }
 *         is_active: { type: boolean, example: true }
 */

/**
 * @swagger
 * /api/RouteLocation/GetStopTypeList:
 *   get:
 *     summary: Stop type dropdown (Custom Location, Depot, Loading Point, Route Stop, Unknown)
 *     tags: [Route Location]
 *     security: [{ bearerAuth: [] }]
 *     responses: { 200: { description: Stop types fetched successfully } }
 */
router.get("/GetStopTypeList", ctrl.GetStopTypeList);

/**
 * @swagger
 * /api/RouteLocation/GetLocationList:
 *   get:
 *     summary: Location grid of one customer
 *     tags: [Route Location]
 *     security: [{ bearerAuth: [] }]
 *     parameters:
 *       - { in: query, name: user_id, required: true, schema: { type: string, format: uuid } }
 *       - { in: query, name: searchText, schema: { type: string } }
 *       - { in: query, name: fk_stop_type_id, schema: { type: string }, description: "One id or comma list" }
 *       - { in: query, name: fk_state_id, schema: { type: integer } }
 *       - { in: query, name: fk_district_id, schema: { type: integer } }
 *       - { in: query, name: is_google_point, schema: { type: boolean } }
 *       - { in: query, name: pageNumber, schema: { type: integer, default: 1 } }
 *       - { in: query, name: pageSize, schema: { type: integer, default: 25 } }
 *     responses: { 200: { description: Locations fetched successfully } }
 */
router.get("/GetLocationList", ctrl.GetLocationList);

/**
 * @swagger
 * /api/RouteLocation/GetLocationDDList:
 *   get:
 *     summary: Location dropdown (id, name, lat, lon), optional stop type filter
 *     tags: [Route Location]
 *     security: [{ bearerAuth: [] }]
 *     parameters:
 *       - { in: query, name: user_id, required: true, schema: { type: string, format: uuid } }
 *       - { in: query, name: fk_stop_type_id, schema: { type: integer } }
 *       - { in: query, name: searchText, schema: { type: string } }
 *     responses: { 200: { description: Locations fetched successfully } }
 */
router.get("/GetLocationDDList", ctrl.GetLocationDDList);

/**
 * @swagger
 * /api/RouteLocation/GetLocation:
 *   get:
 *     summary: One location
 *     tags: [Route Location]
 *     security: [{ bearerAuth: [] }]
 *     parameters:
 *       - { in: query, name: user_id, required: true, schema: { type: string, format: uuid } }
 *       - { in: query, name: pk_location_id, required: true, schema: { type: integer } }
 *     responses: { 200: { description: Location fetched successfully }, 404: { description: Location not found } }
 */
router.get("/GetLocation", ctrl.GetLocation);

/**
 * @swagger
 * /api/RouteLocation/AddLocation:
 *   post:
 *     summary: Add a location
 *     tags: [Route Location]
 *     security: [{ bearerAuth: [] }]
 *     requestBody: { required: true, content: { application/json: { schema: { $ref: '#/components/schemas/RouteLocationInput' } } } }
 *     responses: { 201: { description: Location added successfully }, 409: { description: This location already exists } }
 */
router.post("/AddLocation", ctrl.AddLocation);

/**
 * @swagger
 * /api/RouteLocation/UpdateLocation:
 *   post:
 *     summary: Update a location (send pk_location_id with the add fields)
 *     tags: [Route Location]
 *     security: [{ bearerAuth: [] }]
 *     requestBody:
 *       required: true
 *       content:
 *         application/json:
 *           schema:
 *             allOf:
 *               - $ref: '#/components/schemas/RouteLocationInput'
 *               - { type: object, required: [pk_location_id], properties: { pk_location_id: { type: integer } } }
 *     responses: { 200: { description: Location updated successfully } }
 */
router.post("/UpdateLocation", ctrl.UpdateLocation);

/**
 * @swagger
 * /api/RouteLocation/UpdateLocationGeo:
 *   post:
 *     summary: Move only the map point of a location
 *     tags: [Route Location]
 *     security: [{ bearerAuth: [] }]
 *     requestBody:
 *       required: true
 *       content:
 *         application/json:
 *           schema:
 *             type: object
 *             required: [user_id, pk_location_id, latitude, longitude]
 *             properties:
 *               user_id: { type: string, format: uuid }
 *               pk_location_id: { type: integer }
 *               latitude: { type: number }
 *               longitude: { type: number }
 *               capture_address: { type: string }
 *     responses: { 200: { description: Location point updated successfully } }
 */
router.post("/UpdateLocationGeo", ctrl.UpdateLocationGeo);

/**
 * @swagger
 * /api/RouteLocation/DeleteLocation:
 *   post:
 *     summary: Soft-delete a location (blocked while it is mapped to a route or has a geo-fence)
 *     tags: [Route Location]
 *     security: [{ bearerAuth: [] }]
 *     requestBody:
 *       required: true
 *       content:
 *         application/json:
 *           schema: { type: object, required: [user_id, pk_location_id], properties: { user_id: { type: string, format: uuid }, pk_location_id: { type: integer } } }
 *     responses: { 200: { description: Location deleted successfully }, 409: { description: Location is in use } }
 */
router.post("/DeleteLocation", ctrl.DeleteLocation);

export default router;
