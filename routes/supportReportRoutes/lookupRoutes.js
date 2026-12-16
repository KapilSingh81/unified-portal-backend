import { Router } from "express";
import { portalAuth } from "../../middleware/portalAuth.js";
import * as ctrl from "../../controller/supportReportController/lookupController.js";

const router = Router();
router.use(...portalAuth);

/**
 * @swagger
 * tags:
 *   name: Common Lookups
 *   description: Common dropdown and reference lookup APIs
 */

/**
 * @swagger
 * /api/Common/GetComplaintDDList:
 *   get:
 *     summary: Get complaint categories dropdown list
 *     tags: [Common Lookups]
 *     security:
 *       - bearerAuth: []
 *     responses:
 *       200:
 *         description: Complaint category list fetched
 *       401:
 *         description: Unauthorized
 *       500:
 *         description: Internal server error
 */
router.get("/Common/GetComplaintDDList", ctrl.GetComplaintDDList);

/**
 * @swagger
 * /api/Common/GetRefTypeDDList:
 *   get:
 *     summary: Get complaint reference types dropdown list
 *     tags: [Common Lookups]
 *     security:
 *       - bearerAuth: []
 *     responses:
 *       200:
 *         description: Reference type list fetched
 *       401:
 *         description: Unauthorized
 *       500:
 *         description: Internal server error
 */
router.get("/Common/GetRefTypeDDList", ctrl.GetRefTypeDDList);

/**
 * @swagger
 * /api/Common/GetPriorityDDList:
 *   get:
 *     summary: Get complaint priorities dropdown list
 *     tags: [Common Lookups]
 *     security:
 *       - bearerAuth: []
 *     responses:
 *       200:
 *         description: Priority list fetched
 *       401:
 *         description: Unauthorized
 *       500:
 *         description: Internal server error
 */
router.get("/Common/GetPriorityDDList", ctrl.GetPriorityDDList);

/**
 * @swagger
 * /api/Common/GetSimTypeList:
 *   get:
 *     summary: Get SIM integrator types dropdown list
 *     tags: [Common Lookups]
 *     security:
 *       - bearerAuth: []
 *     responses:
 *       200:
 *         description: SIM type list fetched
 *       401:
 *         description: Unauthorized
 *       500:
 *         description: Internal server error
 */
router.get("/Common/GetSimTypeList", ctrl.GetSimTypeList);

/**
 * @swagger
 * /api/Common/GetDeviceMakeList:
 *   get:
 *     summary: Get device makes dropdown list
 *     tags: [Common Lookups]
 *     security:
 *       - bearerAuth: []
 *     responses:
 *       200:
 *         description: Device make list fetched
 *       401:
 *         description: Unauthorized
 *       500:
 *         description: Internal server error
 */
router.get("/Common/GetDeviceMakeList", ctrl.GetDeviceMakeList);

/**
 * @swagger
 * /api/Common/GetDeviceModelListBymakeId/{makeId}:
 *   get:
 *     summary: Get device models dropdown list by make ID
 *     tags: [Common Lookups]
 *     security:
 *       - bearerAuth: []
 *     parameters:
 *       - in: path
 *         name: makeId
 *         required: true
 *         schema:
 *           type: integer
 *     responses:
 *       200:
 *         description: Device model list fetched
 *       401:
 *         description: Unauthorized
 *       500:
 *         description: Internal server error
 */
router.get("/Common/GetDeviceModelListBymakeId/:makeId", ctrl.GetDeviceModelListBymakeId);

export default router;
