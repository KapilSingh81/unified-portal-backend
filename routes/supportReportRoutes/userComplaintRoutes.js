import { Router } from "express";
import { portalAuth } from "../../middleware/portalAuth.js";
import * as ctrl from "../../controller/supportReportController/userComplaintController.js";

const router = Router();
router.use(...portalAuth);

/**
 * @swagger
 * tags:
 *   name: User Complaints
 *   description: User complaint ticket creation, dashboard, assignment, and response APIs
 */

/**
 * @swagger
 * /api/UserComplaint/NewComplaintRequest:
 *   post:
 *     summary: Create a new user support complaint ticket
 *     tags: [User Complaints]
 *     security:
 *       - bearerAuth: []
 *     requestBody:
 *       required: true
 *       content:
 *         application/json:
 *           schema:
 *             type: object
 *             required: [fk_complaint_category_id, fk_ref_id, fk_complaint_priority]
 *             properties:
 *               fk_client_id:
 *                 type: string
 *                 format: uuid
 *               fk_complaint_category_id:
 *                 type: integer
 *               fk_ref_id:
 *                 type: integer
 *               ref_value:
 *                 type: string
 *               complaint_description:
 *                 type: string
 *               fk_complaint_priority:
 *                 type: integer
 *     responses:
 *       201:
 *         description: Complaint created successfully
 *       400:
 *         description: Invalid complaint category, reference type, priority, or user
 *       401:
 *         description: Unauthorized
 *       500:
 *         description: Internal server error
 */
router.post("/NewComplaintRequest", ctrl.NewComplaintRequest);

/**
 * @swagger
 * /api/UserComplaint/ComplaintDashboard:
 *   post:
 *     summary: Get complaint dashboard counts and list (v1)
 *     tags: [User Complaints]
 *     security:
 *       - bearerAuth: []
 *     requestBody:
 *       required: false
 *       content:
 *         application/json:
 *           schema:
 *             type: object
 *             properties:
 *               request_by:
 *                 type: string
 *                 format: uuid
 *               status_id:
 *                 type: integer
 *                 default: 0
 *                 description: "0=Open, 1=Close"
 *     responses:
 *       200:
 *         description: Complaint dashboard fetched
 *       401:
 *         description: Unauthorized
 *       500:
 *         description: Internal server error
 */
router.post("/ComplaintDashboard", ctrl.ComplaintDashboard);

/**
 * @swagger
 * /api/UserComplaint/ComplaintDashboardV2:
 *   post:
 *     summary: Get complaint dashboard counts and list (v2)
 *     tags: [User Complaints]
 *     security:
 *       - bearerAuth: []
 *     requestBody:
 *       required: false
 *       content:
 *         application/json:
 *           schema:
 *             type: object
 *             properties:
 *               request_by:
 *                 type: string
 *                 format: uuid
 *               status_id:
 *                 type: integer
 *                 default: 0
 *                 description: "Status filter (0 or 1=Pending, 2=Processing, 3=Dispatched, 4=Rejected)"
 *     responses:
 *       200:
 *         description: Complaint dashboard V2 fetched
 *       401:
 *         description: Unauthorized
 *       500:
 *         description: Internal server error
 */
router.post("/ComplaintDashboardV2", ctrl.ComplaintDashboardV2);

/**
 * @swagger
 * /api/UserComplaint/ComplaintDashboardUser:
 *   post:
 *     summary: Get complaints assigned to a support user (v1)
 *     tags: [User Complaints]
 *     security:
 *       - bearerAuth: []
 *     requestBody:
 *       required: false
 *       content:
 *         application/json:
 *           schema:
 *             type: object
 *             properties:
 *               request_by:
 *                 type: string
 *                 format: uuid
 *               status_id:
 *                 type: integer
 *                 default: 0
 *     responses:
 *       200:
 *         description: User complaint dashboard fetched
 *       401:
 *         description: Unauthorized
 *       500:
 *         description: Internal server error
 */
router.post("/ComplaintDashboardUser", ctrl.ComplaintDashboardUser);

/**
 * @swagger
 * /api/UserComplaint/ComplaintDashboardUserV2:
 *   post:
 *     summary: Get complaints assigned to a support user (v2)
 *     tags: [User Complaints]
 *     security:
 *       - bearerAuth: []
 *     requestBody:
 *       required: false
 *       content:
 *         application/json:
 *           schema:
 *             type: object
 *             properties:
 *               request_by:
 *                 type: string
 *                 format: uuid
 *               status_id:
 *                 type: integer
 *                 default: 0
 *     responses:
 *       200:
 *         description: User complaint dashboard V2 fetched
 *       401:
 *         description: Unauthorized
 *       500:
 *         description: Internal server error
 */
router.post("/ComplaintDashboardUserV2", ctrl.ComplaintDashboardUserV2);

/**
 * @swagger
 * /api/UserComplaint/AssignComplaint:
 *   post:
 *     summary: Assign a complaint ticket to a support team user
 *     tags: [User Complaints]
 *     security:
 *       - bearerAuth: []
 *     requestBody:
 *       required: true
 *       content:
 *         application/json:
 *           schema:
 *             type: object
 *             required: [pk_complaint_id, fk_assign_user_id]
 *             properties:
 *               pk_complaint_id:
 *                 type: integer
 *               fk_assign_user_id:
 *                 type: string
 *                 format: uuid
 *               action_description:
 *                 type: string
 *     responses:
 *       200:
 *         description: Complaint assigned
 *       401:
 *         description: Unauthorized
 *       404:
 *         description: Complaint not found
 *       500:
 *         description: Internal server error
 */
router.post("/AssignComplaint", ctrl.AssignComplaint);

/**
 * @swagger
 * /api/UserComplaint/ComplaintResponse:
 *   post:
 *     summary: Submit a new complaint resolution response
 *     tags: [User Complaints]
 *     security:
 *       - bearerAuth: []
 *     requestBody:
 *       required: true
 *       content:
 *         application/json:
 *           schema:
 *             type: object
 *             required: [pk_complaint_id]
 *             properties:
 *               pk_complaint_id:
 *                 type: integer
 *               action_description:
 *                 type: string
 *               is_closed:
 *                 type: integer
 *                 default: 0
 *                 description: "0=Open, 1=Closed"
 *               fk_complaint_status_id:
 *                 type: integer
 *     responses:
 *       200:
 *         description: Complaint response recorded
 *       401:
 *         description: Unauthorized
 *       404:
 *         description: Complaint not found
 *       500:
 *         description: Internal server error
 */
router.post("/ComplaintResponse", ctrl.ComplaintResponse);

/**
 * @swagger
 * /api/UserComplaint/OldComplaintRequest:
 *   post:
 *     summary: Record a customer/old complaint follow-up response
 *     tags: [User Complaints]
 *     security:
 *       - bearerAuth: []
 *     requestBody:
 *       required: true
 *       content:
 *         application/json:
 *           schema:
 *             type: object
 *             required: [pk_complaint_id]
 *             properties:
 *               pk_complaint_id:
 *                 type: integer
 *               action_description:
 *                 type: string
 *               is_closed:
 *                 type: integer
 *                 default: 0
 *               fk_complaint_status_id:
 *                 type: integer
 *     responses:
 *       200:
 *         description: Complaint response recorded
 *       401:
 *         description: Unauthorized
 *       404:
 *         description: Complaint not found
 *       500:
 *         description: Internal server error
 */
router.post("/OldComplaintRequest", ctrl.OldComplaintRequest);

/**
 * @swagger
 * /api/UserComplaint/GetSupportTeamList:
 *   post:
 *     summary: List support team members in the user's company
 *     tags: [User Complaints]
 *     security:
 *       - bearerAuth: []
 *     responses:
 *       200:
 *         description: Support team fetched
 *       401:
 *         description: Unauthorized
 *       500:
 *         description: Internal server error
 */
router.post("/GetSupportTeamList", ctrl.GetSupportTeamList);

export default router;
