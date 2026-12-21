import { Router } from "express";
import { portalAuth } from "../../middleware/portalAuth.js";
import * as ctrl from "../../controller/masterController/routeStopTypeController.js";

const router = Router();
router.use(...portalAuth);

/**
 * @swagger
 * tags:
 *   name: Route Stop Type
 *   description: Stop Type master — source of the Stop Type dropdown on Add Location (table route_stop_type_master)
 *
 * components:
 *   schemas:
 *     RouteStopTypeInput:
 *       type: object
 *       required: [stop_type_name]
 *       properties:
 *         stop_type_name: { type: string, example: Bus Terminal }
 *         is_active: { type: boolean, example: true }
 *         is_global: { type: boolean, example: false, description: "Super admin only: shared with every company" }
 */

/**
 * @swagger
 * /api/RouteStopType/GetStopTypeList:
 *   get:
 *     summary: Stop type grid (global + own company) with usage count
 *     tags: [Route Stop Type]
 *     security: [{ bearerAuth: [] }]
 *     parameters:
 *       - { in: query, name: searchText, schema: { type: string } }
 *       - { in: query, name: is_active, schema: { type: boolean } }
 *       - { in: query, name: pageNumber, schema: { type: integer, default: 1 } }
 *       - { in: query, name: pageSize, schema: { type: integer, default: 25 } }
 *     responses: { 200: { description: Stop types fetched successfully } }
 */
router.get("/GetStopTypeList", ctrl.GetStopTypeList);

/**
 * @swagger
 * /api/RouteStopType/GetStopType:
 *   get:
 *     summary: One stop type
 *     tags: [Route Stop Type]
 *     security: [{ bearerAuth: [] }]
 *     parameters:
 *       - { in: query, name: pk_stop_type_id, required: true, schema: { type: integer } }
 *     responses: { 200: { description: Stop type fetched successfully }, 404: { description: Stop type not found } }
 */
router.get("/GetStopType", ctrl.GetStopType);

/**
 * @swagger
 * /api/RouteStopType/AddStopType:
 *   post:
 *     summary: Add a stop type (admin)
 *     tags: [Route Stop Type]
 *     security: [{ bearerAuth: [] }]
 *     requestBody: { required: true, content: { application/json: { schema: { $ref: '#/components/schemas/RouteStopTypeInput' } } } }
 *     responses: { 201: { description: Stop type added successfully }, 403: { description: Admin only }, 409: { description: Stop type already exists } }
 */
router.post("/AddStopType", ctrl.AddStopType);

/**
 * @swagger
 * /api/RouteStopType/UpdateStopType:
 *   post:
 *     summary: Update a stop type (admin; global types super admin only)
 *     tags: [Route Stop Type]
 *     security: [{ bearerAuth: [] }]
 *     requestBody:
 *       required: true
 *       content:
 *         application/json:
 *           schema:
 *             type: object
 *             required: [pk_stop_type_id, stop_type_name]
 *             properties:
 *               pk_stop_type_id: { type: integer }
 *               stop_type_name: { type: string }
 *               is_active: { type: boolean }
 *     responses: { 200: { description: Stop type updated successfully } }
 */
router.post("/UpdateStopType", ctrl.UpdateStopType);

/**
 * @swagger
 * /api/RouteStopType/DeleteStopType:
 *   post:
 *     summary: Soft-delete a stop type (blocked while locations use it)
 *     tags: [Route Stop Type]
 *     security: [{ bearerAuth: [] }]
 *     requestBody:
 *       required: true
 *       content:
 *         application/json:
 *           schema: { type: object, required: [pk_stop_type_id], properties: { pk_stop_type_id: { type: integer } } }
 *     responses: { 200: { description: Stop type deleted successfully }, 409: { description: Stop type is used by locations } }
 */
router.post("/DeleteStopType", ctrl.DeleteStopType);

export default router;
