import { Router } from "express";
import { portalAuth } from "../../middleware/portalAuth.js";
import * as ctrl from "../../controller/simController/simDashboardController.js";

const router = Router();
router.use(...portalAuth);

/**
 * @swagger
 * tags:
 *   name: SIM Dashboard
 *   description: SIM activation / renewal dashboard (bucket counts, list, request, status, reject)
 */

/**
 * @swagger
 * /api/SimDashboard/GetSimDashboardCount/{simTypeId}:
 *   get:
 *     summary: Count device SIMs per bucket (inactive, expiredSoon, live, expired, liveOther, allcount)
 *     tags: [SIM Dashboard]
 *     security:
 *       - bearerAuth: []
 *     parameters:
 *       - in: path
 *         name: simTypeId
 *         required: true
 *         schema:
 *           type: integer
 *     responses:
 *       200:
 *         description: Counts fetched
 */
router.get("/GetSimDashboardCount/:simTypeId", ctrl.GetSimDashboardCount);

/**
 * @swagger
 * /api/SimDashboard/GetSimStatusList:
 *   post:
 *     summary: Paged SIM list for one bucket (1 inactive, 4 renewal, 5 live, 6 reactivation, 7 other, 8 all)
 *     tags: [SIM Dashboard]
 *     security:
 *       - bearerAuth: []
 *     requestBody:
 *       required: true
 *       content:
 *         application/json:
 *           schema:
 *             type: object
 *             required: [sim_type_id, simStatusType]
 *             properties:
 *               sim_type_id: { type: integer, example: 1 }
 *               simStatusType: { type: integer, example: 4 }
 *               pageNumber: { type: integer, example: 1 }
 *               pageSize: { type: integer, example: 25 }
 *               searchTerm: { type: string }
 *               exportAll: { type: boolean, description: "Return every row (Excel export)" }
 *     responses:
 *       200:
 *         description: "{ totalCount, pageNumber, pageSize, records }"
 */
router.post("/GetSimStatusList", ctrl.GetSimStatusList);

/**
 * @swagger
 * /api/SimDashboard/GetSimRequestOptions/{iccid}:
 *   get:
 *     summary: Required action (OP/RN/OPTP/RAC) and the owner's plans for one ICCID
 *     tags: [SIM Dashboard]
 *     security:
 *       - bearerAuth: []
 *     parameters:
 *       - in: path
 *         name: iccid
 *         required: true
 *         schema:
 *           type: string
 *     responses:
 *       200:
 *         description: "{ iccid, imei, action, plans }"
 *       400:
 *         description: No action for this SIM status, or a request is already pending
 */
router.get("/GetSimRequestOptions/:iccid", ctrl.GetSimRequestOptions);

/**
 * @swagger
 * /api/SimDashboard/GenerateSimRequest:
 *   post:
 *     summary: Create an activation / renewal request for one ICCID (debits the wallet)
 *     tags: [SIM Dashboard]
 *     security:
 *       - bearerAuth: []
 *     requestBody:
 *       required: true
 *       content:
 *         application/json:
 *           schema:
 *             type: object
 *             required: [iccid, pk_plan_id]
 *             properties:
 *               iccid: { type: string }
 *               pk_plan_id: { type: integer }
 *               months: { type: integer, example: 12 }
 *     responses:
 *       201:
 *         description: Request queued
 *       400:
 *         description: Validation / wallet / plan error
 */
router.post("/GenerateSimRequest", ctrl.GenerateSimRequest);

/**
 * @swagger
 * /api/SimDashboard/CheckSimRequestStatus/{ticketId}:
 *   get:
 *     summary: Refresh a request's status and sync it onto the SIM
 *     tags: [SIM Dashboard]
 *     security:
 *       - bearerAuth: []
 *     parameters:
 *       - in: path
 *         name: ticketId
 *         required: true
 *         schema:
 *           type: string
 *     responses:
 *       200:
 *         description: Status refreshed
 */
router.get("/CheckSimRequestStatus/:ticketId", ctrl.CheckSimRequestStatus);

/**
 * @swagger
 * /api/SimDashboard/UpdateSimDetail/{iccid}:
 *   get:
 *     summary: Pull the latest SIM details from Taisys
 *     tags: [SIM Dashboard]
 *     security:
 *       - bearerAuth: []
 *     parameters:
 *       - in: path
 *         name: iccid
 *         required: true
 *         schema:
 *           type: string
 *     responses:
 *       200:
 *         description: SIM details updated
 */
router.get("/UpdateSimDetail/:iccid", ctrl.UpdateSimDetail);

/**
 * @swagger
 * /api/SimDashboard/RejectSimRequest:
 *   post:
 *     summary: Reject a PENDING request and refund the wallet
 *     tags: [SIM Dashboard]
 *     security:
 *       - bearerAuth: []
 *     requestBody:
 *       required: true
 *       content:
 *         application/json:
 *           schema:
 *             type: object
 *             required: [req_id]
 *             properties:
 *               req_id: { type: string, description: "Ticket id / request no" }
 *     responses:
 *       200:
 *         description: Rejected and refunded
 */
router.post("/RejectSimRequest", ctrl.RejectSimRequest);

export default router;
