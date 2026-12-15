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
 * /api/Common/GetCompanyList:
 *   get:
 *     summary: Get active company dropdown list
 *     tags: [Common Lookups]
 *     security:
 *       - bearerAuth: []
 *     responses:
 *       200:
 *         description: Company list fetched
 *       401:
 *         description: Unauthorized
 *       500:
 *         description: Internal server error
 */
router.get("/Common/GetCompanyList", ctrl.GetCompanyList);

/**
 * @swagger
 * /api/Common/GetRoleList:
 *   get:
 *     summary: Get active role dropdown list for a company
 *     tags: [Common Lookups]
 *     security:
 *       - bearerAuth: []
 *     parameters:
 *       - in: query
 *         name: companyId
 *         required: false
 *         schema:
 *           type: string
 *           format: uuid
 *     responses:
 *       200:
 *         description: Role list fetched
 *       401:
 *         description: Unauthorized
 *       500:
 *         description: Internal server error
 */
router.get("/Common/GetRoleList", ctrl.GetRoleList);

/**
 * @swagger
 * /api/Common/GetUserList:
 *   get:
 *     summary: Get active user dropdown list for a company
 *     tags: [Common Lookups]
 *     security:
 *       - bearerAuth: []
 *     parameters:
 *       - in: query
 *         name: companyId
 *         required: false
 *         schema:
 *           type: string
 *           format: uuid
 *     responses:
 *       200:
 *         description: User list fetched
 *       401:
 *         description: Unauthorized
 *       500:
 *         description: Internal server error
 */
router.get("/Common/GetUserList", ctrl.GetUserList);

/**
 * @swagger
 * /api/Common/GetUsersByRole/{roleId}:
 *   get:
 *     summary: Get active users filtered by role ID
 *     tags: [Common Lookups]
 *     security:
 *       - bearerAuth: []
 *     parameters:
 *       - in: path
 *         name: roleId
 *         required: true
 *         schema:
 *           type: string
 *           format: uuid
 *       - in: query
 *         name: companyId
 *         required: false
 *         schema:
 *           type: string
 *           format: uuid
 *     responses:
 *       200:
 *         description: Users by role fetched
 *       401:
 *         description: Unauthorized
 *       500:
 *         description: Internal server error
 */
router.get("/Common/GetUsersByRole/:roleId", ctrl.GetUsersByRole);

/**
 * @swagger
 * /api/Common/GetUserHierarchy:
 *   get:
 *     summary: Get user subtree hierarchy for the authenticated user
 *     tags: [Common Lookups]
 *     security:
 *       - bearerAuth: []
 *     responses:
 *       200:
 *         description: User hierarchy fetched
 *       401:
 *         description: Unauthorized
 *       500:
 *         description: Internal server error
 */
router.get("/Common/GetUserHierarchy", ctrl.GetUserHierarchy);

/**
 * @swagger
 * /api/Common/GetIdProofTypeList:
 *   get:
 *     summary: Get ID proof types dropdown list
 *     tags: [Common Lookups]
 *     security:
 *       - bearerAuth: []
 *     responses:
 *       200:
 *         description: ID proof types fetched
 *       401:
 *         description: Unauthorized
 *       500:
 *         description: Internal server error
 */
router.get("/Common/GetIdProofTypeList", ctrl.GetIdProofTypeList);

/**
 * @swagger
 * /api/Common/GetAssetTypeList:
 *   get:
 *     summary: Get asset types dropdown list
 *     tags: [Common Lookups]
 *     security:
 *       - bearerAuth: []
 *     responses:
 *       200:
 *         description: Asset types fetched
 *       401:
 *         description: Unauthorized
 *       500:
 *         description: Internal server error
 */
router.get("/Common/GetAssetTypeList", ctrl.GetAssetTypeList);

/**
 * @swagger
 * /api/Common/GetAssetSubTypeList:
 *   get:
 *     summary: Get asset subtypes dropdown list
 *     tags: [Common Lookups]
 *     security:
 *       - bearerAuth: []
 *     parameters:
 *       - in: query
 *         name: assetId
 *         required: false
 *         schema:
 *           type: integer
 *     responses:
 *       200:
 *         description: Asset subtypes fetched
 *       401:
 *         description: Unauthorized
 *       500:
 *         description: Internal server error
 */
router.get("/Common/GetAssetSubTypeList", ctrl.GetAssetSubTypeList);

/**
 * @swagger
 * /api/Common/GetGeoFenceList:
 *   get:
 *     summary: Get geofence areas dropdown list
 *     tags: [Common Lookups]
 *     security:
 *       - bearerAuth: []
 *     responses:
 *       200:
 *         description: Geofence list fetched
 *       401:
 *         description: Unauthorized
 *       500:
 *         description: Internal server error
 */
router.get("/Common/GetGeoFenceList", ctrl.GetGeoFenceList);

/**
 * @swagger
 * /api/Common/GetGeoFenceData:
 *   get:
 *     summary: Get geofence area details by ID
 *     tags: [Common Lookups]
 *     security:
 *       - bearerAuth: []
 *     parameters:
 *       - in: query
 *         name: geoFenceId
 *         required: false
 *         schema:
 *           type: integer
 *     responses:
 *       200:
 *         description: Geofence data fetched
 *       401:
 *         description: Unauthorized
 *       500:
 *         description: Internal server error
 */
router.get("/Common/GetGeoFenceData", ctrl.GetGeoFenceData);

/**
 * @swagger
 * /api/Common/GetDeviceList:
 *   get:
 *     summary: Get devices dropdown list
 *     tags: [Common Lookups]
 *     security:
 *       - bearerAuth: []
 *     responses:
 *       200:
 *         description: Device list fetched
 *       401:
 *         description: Unauthorized
 *       500:
 *         description: Internal server error
 */
router.get("/Common/GetDeviceList", ctrl.GetDeviceList);

/**
 * @swagger
 * /api/Common/RequestStatusList:
 *   get:
 *     summary: Get request statuses dropdown list
 *     tags: [Common Lookups]
 *     security:
 *       - bearerAuth: []
 *     responses:
 *       200:
 *         description: Request status list fetched
 *       401:
 *         description: Unauthorized
 *       500:
 *         description: Internal server error
 */
router.get("/Common/RequestStatusList", ctrl.RequestStatusList);

/**
 * @swagger
 * /api/Common/GetStateListOnDeviceType:
 *   get:
 *     summary: Get active states dropdown list
 *     tags: [Common Lookups]
 *     security:
 *       - bearerAuth: []
 *     responses:
 *       200:
 *         description: State list fetched
 *       401:
 *         description: Unauthorized
 *       500:
 *         description: Internal server error
 */
router.get("/Common/GetStateListOnDeviceType", ctrl.GetStateListOnDeviceType);

/**
 * @swagger
 * /api/Common/GetPlanListBasedOnState:
 *   post:
 *     summary: Get authority plans dropdown list by state ID
 *     tags: [Common Lookups]
 *     security:
 *       - bearerAuth: []
 *     requestBody:
 *       required: true
 *       content:
 *         application/json:
 *           schema:
 *             type: object
 *             required: [state_Id]
 *             properties:
 *               state_Id:
 *                 type: integer
 *     responses:
 *       200:
 *         description: Plan list fetched
 *       401:
 *         description: Unauthorized
 *       500:
 *         description: Internal server error
 */
router.post("/Common/GetPlanListBasedOnState", ctrl.GetPlanListBasedOnState);

/**
 * @swagger
 * /api/Common/GetPaymentModeList:
 *   get:
 *     summary: Get payment modes dropdown list
 *     tags: [Common Lookups]
 *     security:
 *       - bearerAuth: []
 *     responses:
 *       200:
 *         description: Payment mode list fetched
 *       401:
 *         description: Unauthorized
 *       500:
 *         description: Internal server error
 */
router.get("/Common/GetPaymentModeList", ctrl.GetPaymentModeList);

/**
 * @swagger
 * /api/Common/GetPaymentStatusList:
 *   get:
 *     summary: Get payment statuses dropdown list
 *     tags: [Common Lookups]
 *     security:
 *       - bearerAuth: []
 *     responses:
 *       200:
 *         description: Payment status list fetched
 *       401:
 *         description: Unauthorized
 *       500:
 *         description: Internal server error
 */
router.get("/Common/GetPaymentStatusList", ctrl.GetPaymentStatusList);

/**
 * @swagger
 * /api/Common/GetSupportGroupList:
 *   get:
 *     summary: Get support groups dropdown list
 *     tags: [Common Lookups]
 *     security:
 *       - bearerAuth: []
 *     parameters:
 *       - in: query
 *         name: companyId
 *         required: false
 *         schema:
 *           type: string
 *           format: uuid
 *     responses:
 *       200:
 *         description: Support group dropdown list fetched
 *       401:
 *         description: Unauthorized
 *       500:
 *         description: Internal server error
 */
router.get("/Common/GetSupportGroupList", ctrl.GetSupportGroupDDList);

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
 * /api/Common/GetServiceDDList:
 *   get:
 *     summary: Get services dropdown list
 *     tags: [Common Lookups]
 *     security:
 *       - bearerAuth: []
 *     responses:
 *       200:
 *         description: Service dropdown list fetched
 *       401:
 *         description: Unauthorized
 *       500:
 *         description: Internal server error
 */
router.get("/Common/GetServiceDDList", ctrl.GetServiceDDList);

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

/**
 * @swagger
 * /api/Common/GetSimProfile:
 *   get:
 *     summary: Get SIM profiles dropdown list
 *     tags: [Common Lookups]
 *     security:
 *       - bearerAuth: []
 *     responses:
 *       200:
 *         description: SIM profile list fetched
 *       401:
 *         description: Unauthorized
 *       500:
 *         description: Internal server error
 */
router.get("/Common/GetSimProfile", ctrl.GetSimProfile);

/**
 * @swagger
 * /api/Common/GetSimProfile/{serviceId}:
 *   get:
 *     summary: Get SIM profiles dropdown list filtered by service ID
 *     tags: [Common Lookups]
 *     security:
 *       - bearerAuth: []
 *     parameters:
 *       - in: path
 *         name: serviceId
 *         required: true
 *         schema:
 *           type: integer
 *     responses:
 *       200:
 *         description: SIM profile list fetched
 *       401:
 *         description: Unauthorized
 *       500:
 *         description: Internal server error
 */
router.get("/Common/GetSimProfile/:serviceId", ctrl.GetSimProfile);

export default router;
