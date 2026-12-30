import { distanceController } from "../controller/distanceController.js";
import { dayWiseDurationReportController } from "../controller/dayWiseDurationController.js";
import {
    durationDeviceDetailController,
    durationReportController,
} from "../controller/durationController.js";
import {
    idleReportController,
    idleDeviceDetailController,
} from "../controller/idleController.js";
import { overspeedDeviceDetailController, overspeedReportController } from "../controller/overspeedController.js";
import { tripDeviceDetailController, tripReportController } from "../controller/tripController.js";
import Auth from "../middleware/auth.js";
import express from "express";

const reportsRoutes = express.Router();

/**
 * @swagger
 * /api/report/distanceReport:
 *   post:
 *     summary: Datewise distance (km) of a user's devices between fromDate and toDate
 *     tags: [Reports]
 *     security:
 *       - bearerAuth: []
 *     requestBody:
 *       required: true
 *       content:
 *         application/json:
 *           schema:
 *             type: object
 *             required: [userId, fromDate, toDate]
 *             properties:
 *               userId:
 *                 type: string
 *                 format: uuid
 *                 description: Central user id whose devices are used
 *               deviceId:
 *                 type: array
 *                 items:
 *                   type: integer
 *                 description: >
 *                   Optional. Array of device ids to calculate. A single id (12)
 *                   or a comma-separated string ("11,12") is also accepted.
 *                   If omitted or empty, all devices of the user are used.
 *                 example: [11, 12]
 *               fromDate:
 *                 type: string
 *                 example: "2026-11-01"
 *               toDate:
 *                 type: string
 *                 example: "2026-11-15"
 *     responses:
 *       200:
 *         description: Distance summary
 *         content:
 *           application/json:
 *             schema:
 *               type: object
 *               properties:
 *                 success:
 *                   type: boolean
 *                   example: true
 *                 message:
 *                   type: string
 *                   example: Success
 *                 data:
 *                   type: object
 *                   properties:
 *                     from:
 *                       type: string
 *                       example: "2026-11-01"
 *                     to:
 *                       type: string
 *                       example: "2026-11-15"
 *                     total_km:
 *                       type: string
 *                       example: "245.38"
 *                     devices:
 *                       type: array
 *                       items:
 *                         type: object
 *                         properties:
 *                           device_id:
 *                             type: integer
 *                             example: 11
 *                           vehicle_no:
 *                             type: string
 *                             example: HR26DB4373
 *                           total_km:
 *                             type: string
 *                             example: "120.50"
 *                           daily:
 *                             type: array
 *                             items:
 *                               type: object
 *                               properties:
 *                                 date:
 *                                   type: string
 *                                   example: "2026-11-01"
 *                                 device_id:
 *                                   type: integer
 *                                   example: 11
 *                                 vehicle_no:
 *                                   type: string
 *                                   example: HR26DB4373
 *                                 km:
 *                                   type: string
 *                                   example: "12.40"
 *       400:
 *         description: Missing or invalid parameters
 *       404:
 *         description: No device found
 */
reportsRoutes.post("/distanceReport", Auth, distanceController);

/**
 * @swagger
 * /api/report/idleReports:
 *   post:
 *     summary: Idle report summary (ignition ON, speed 0) per device, without child data
 *     tags: [Reports]
 *     security:
 *       - bearerAuth: []
 *     requestBody:
 *       required: true
 *       content:
 *         application/json:
 *           schema:
 *             type: object
 *             required: [userId, fromDate, toDate]
 *             properties:
 *               userId:
 *                 type: string
 *                 format: uuid
 *                 example: d20b5f31-6ddc-4345-9405-e19cc5a78697
 *               deviceId:
 *                 description: Optional. Array or comma separated ids. If omitted, all devices of the user are returned.
 *                 type: array
 *                 items:
 *                   type: integer
 *                 example: [11, 12]
 *               timeDuration:
 *                 description: Minimum idle duration in minutes. Default 0 returns all idle events.
 *                 type: number
 *                 default: 0
 *                 example: 2
 *               fromDate:
 *                 description: "YYYY-MM-DD or YYYY-MM-DD HH:mm"
 *                 type: string
 *                 example: "2026-11-01 05:00"
 *               toDate:
 *                 description: "YYYY-MM-DD or YYYY-MM-DD HH:mm"
 *                 type: string
 *                 example: "2026-11-15 08:00"
 *     responses:
 *       200:
 *         description: Success
 *         content:
 *           application/json:
 *             schema:
 *               type: object
 *               properties:
 *                 success:
 *                   type: boolean
 *                   example: true
 *                 message:
 *                   type: string
 *                   example: Success
 *                 data:
 *                   type: object
 *                   properties:
 *                     from:
 *                       type: string
 *                       example: "2026-11-01 05:00:00"
 *                     to:
 *                       type: string
 *                       example: "2026-11-15 08:00:59"
 *                     time_duration_minutes:
 *                       type: number
 *                       example: 2
 *                     devices:
 *                       type: array
 *                       items:
 *                         type: object
 *                         properties:
 *                           device_id:
 *                             type: integer
 *                             example: 11
 *                           vehicle_no:
 *                             type: string
 *                             example: HR26DB4373
 *                           total_idle_count:
 *                             type: integer
 *                             example: 33
 *                           total_idle_duration:
 *                             type: string
 *                             example: "00:08:33"
 *       400:
 *         description: Validation error
 *       404:
 *         description: No device found
 *       500:
 *         description: Server error
 */
reportsRoutes.post("/idleReports", Auth, idleReportController);

/**
 * @swagger
 * /api/report/idleDeviceDetail:
 *   post:
 *     summary: Idle events (child data) of one device, paginated, called when a device row is clicked
 *     tags: [Reports]
 *     security:
 *       - bearerAuth: []
 *     requestBody:
 *       required: true
 *       content:
 *         application/json:
 *           schema:
 *             type: object
 *             required: [userId, deviceId, fromDate, toDate]
 *             properties:
 *               userId:
 *                 type: string
 *                 format: uuid
 *                 example: d20b5f31-6ddc-4345-9405-e19cc5a78697
 *               deviceId:
 *                 description: Exactly one device id.
 *                 type: array
 *                 items:
 *                   type: integer
 *                 example: [12]
 *               timeDuration:
 *                 description: Minimum idle duration in minutes. Send the same value as the summary call.
 *                 type: number
 *                 default: 0
 *                 example: 0
 *               page:
 *                 description: Page number, starts from 1.
 *                 type: integer
 *                 default: 1
 *                 example: 1
 *               limit:
 *                 description: Events per page (max 200).
 *                 type: integer
 *                 default: 50
 *                 example: 50
 *               fromDate:
 *                 description: "YYYY-MM-DD or YYYY-MM-DD HH:mm"
 *                 type: string
 *                 example: "2026-11-18 10:00:00"
 *               toDate:
 *                 description: "YYYY-MM-DD or YYYY-MM-DD HH:mm"
 *                 type: string
 *                 example: "2026-11-18 12:30:00"
 *     responses:
 *       200:
 *         description: Success
 *         content:
 *           application/json:
 *             schema:
 *               type: object
 *               properties:
 *                 success:
 *                   type: boolean
 *                   example: true
 *                 message:
 *                   type: string
 *                   example: Success
 *                 data:
 *                   type: object
 *                   properties:
 *                     from:
 *                       type: string
 *                       example: "2026-11-18 10:00:00"
 *                     to:
 *                       type: string
 *                       example: "2026-11-18 12:30:59"
 *                     time_duration_minutes:
 *                       type: number
 *                       example: 0
 *                     device_id:
 *                       type: integer
 *                       example: 12
 *                     vehicle_no:
 *                       type: string
 *                       example: DL8CAS3463
 *                     total_idle_count:
 *                       type: integer
 *                       description: Total idle events in the full range (not just this page).
 *                       example: 33
 *                     total_idle_duration:
 *                       type: string
 *                       description: Total idle duration of the full range.
 *                       example: "00:08:33"
 *                     pagination:
 *                       type: object
 *                       properties:
 *                         page:
 *                           type: integer
 *                           example: 1
 *                         limit:
 *                           type: integer
 *                           example: 50
 *                         total:
 *                           type: integer
 *                           example: 33
 *                         total_pages:
 *                           type: integer
 *                           example: 1
 *                         has_next:
 *                           type: boolean
 *                           example: false
 *                         has_prev:
 *                           type: boolean
 *                           example: false
 *                     idle:
 *                       type: array
 *                       items:
 *                         type: object
 *                         properties:
 *                           from_time:
 *                             type: string
 *                             example: "2026-11-18 10:22:24"
 *                           to_time:
 *                             type: string
 *                             example: "2026-11-18 10:22:58"
 *                           duration:
 *                             type: string
 *                             example: "00:00:34"
 *                           latitude:
 *                             type: number
 *                             example: 28.600715
 *                           longitude:
 *                             type: number
 *                             example: 77.215405
 *                           location:
 *                             type: string
 *                             nullable: true
 *                             example: Connaught Place, New Delhi
 *       400:
 *         description: Validation error (exactly one deviceId is required)
 *       404:
 *         description: No device found
 *       500:
 *         description: Server error
 */
reportsRoutes.post("/idleDeviceDetail", Auth, idleDeviceDetailController);

/**
 * @swagger
 * /api/report/tripReports:
 *   post:
 *     summary: Trip report summary (ignition ON or speed > 0) per device, without child data
 *     tags: [Reports]
 *     security:
 *       - bearerAuth: []
 *     requestBody:
 *       required: true
 *       content:
 *         application/json:
 *           schema:
 *             type: object
 *             required: [userId, fromDate, toDate]
 *             properties:
 *               userId:
 *                 type: string
 *                 format: uuid
 *                 example: d20b5f31-6ddc-4345-9405-e19cc5a78697
 *               deviceId:
 *                 description: Optional. If omitted, all devices of the user are returned.
 *                 type: array
 *                 items:
 *                   type: integer
 *                 example: [11, 12]
 *               fromDate:
 *                 description: "YYYY-MM-DD or YYYY-MM-DD HH:mm"
 *                 type: string
 *                 example: "2026-11-18 10:00:00"
 *               toDate:
 *                 description: "YYYY-MM-DD or YYYY-MM-DD HH:mm"
 *                 type: string
 *                 example: "2026-11-18 12:30:00"
 *     responses:
 *       200:
 *         description: Success
 *         content:
 *           application/json:
 *             schema:
 *               type: object
 *               properties:
 *                 success:
 *                   type: boolean
 *                 message:
 *                   type: string
 *                 data:
 *                   type: object
 *                   properties:
 *                     from:
 *                       type: string
 *                     to:
 *                       type: string
 *                     time_duration_minutes:
 *                       type: number
 *                     devices:
 *                       type: array
 *                       items:
 *                         type: object
 *                         properties:
 *                           device_id:
 *                             type: integer
 *                             example: 12
 *                           vehicle_no:
 *                             type: string
 *                             example: DL8CAS3463
 *                           total_trip_count:
 *                             type: integer
 *                             example: 4
 *                           total_trip_duration:
 *                             type: string
 *                             example: "01:25:10"
 *                           total_distance_km:
 *                             type: string
 *                             example: "42.35"
 *       400:
 *         description: Validation error
 *       404:
 *         description: No device found
 */
reportsRoutes.post("/tripReports", Auth, tripReportController);

/**
 * @swagger
 * /api/report/tripDeviceDetail:
 *   post:
 *     summary: Trips of one device, paginated, called when a device row is clicked
 *     tags: [Reports]
 *     security:
 *       - bearerAuth: []
 *     requestBody:
 *       required: true
 *       content:
 *         application/json:
 *           schema:
 *             type: object
 *             required: [userId, deviceId, fromDate, toDate]
 *             properties:
 *               userId:
 *                 type: string
 *                 format: uuid
 *               deviceId:
 *                 description: Exactly one device id.
 *                 type: array
 *                 items:
 *                   type: integer
 *                 example: [12]
 *               page:
 *                 type: integer
 *                 default: 1
 *               limit:
 *                 description: Trips per page (max 200).
 *                 type: integer
 *                 default: 50
 *               fromDate:
 *                 type: string
 *                 example: "2026-11-18 10:00:00"
 *               toDate:
 *                 type: string
 *                 example: "2026-11-18 12:30:00"
 *     responses:
 *       200:
 *         description: Success
 *         content:
 *           application/json:
 *             schema:
 *               type: object
 *               properties:
 *                 success:
 *                   type: boolean
 *                 message:
 *                   type: string
 *                 data:
 *                   type: object
 *                   properties:
 *                     device_id:
 *                       type: integer
 *                     vehicle_no:
 *                       type: string
 *                     total_trip_count:
 *                       type: integer
 *                     total_trip_duration:
 *                       type: string
 *                     total_distance_km:
 *                       type: string
 *                     pagination:
 *                       type: object
 *                       properties:
 *                         page:
 *                           type: integer
 *                         limit:
 *                           type: integer
 *                         total:
 *                           type: integer
 *                         total_pages:
 *                           type: integer
 *                         has_next:
 *                           type: boolean
 *                         has_prev:
 *                           type: boolean
 *                     trips:
 *                       type: array
 *                       items:
 *                         type: object
 *                         properties:
 *                           from_time:
 *                             type: string
 *                             example: "2026-11-18 10:22:24"
 *                           to_time:
 *                             type: string
 *                             example: "2026-11-18 10:58:10"
 *                           duration:
 *                             type: string
 *                             example: "00:35:46"
 *                           distance_km:
 *                             type: string
 *                             example: "12.40"
 *                           max_speed:
 *                             type: number
 *                             example: 62
 *                           start_latitude:
 *                             type: number
 *                           start_longitude:
 *                             type: number
 *                           end_latitude:
 *                             type: number
 *                           end_longitude:
 *                             type: number
 *                           start_location:
 *                             type: string
 *                             nullable: true
 *                           end_location:
 *                             type: string
 *                             nullable: true
 *       400:
 *         description: Validation error (exactly one deviceId is required)
 *       404:
 *         description: No device found
 */
reportsRoutes.post("/tripDeviceDetail", Auth, tripDeviceDetailController);

/**
 * @swagger
 * /api/report/durationReports:
 *   post:
 *     summary: Duration report summary (running, idle, stop, inactive durations and distance) per device, without child data
 *     tags: [Reports]
 *     security:
 *       - bearerAuth: []
 *     requestBody:
 *       required: true
 *       content:
 *         application/json:
 *           schema:
 *             type: object
 *             required: [userId, FromTime, ToTime]
 *             properties:
 *               userId:
 *                 type: string
 *                 format: uuid
 *                 example: d20b5f31-6ddc-4345-9405-e19cc5a78697
 *               deviceId:
 *                 description: Optional. Array or comma separated ids. If omitted, all devices of the user are returned.
 *                 type: array
 *                 items:
 *                   type: integer
 *                 example: [11, 12]
 *               FromTime:
 *                 description: "YYYY-MM-DD, YYYY-MM-DD HH:mm, or YYYY-MM-DD HH:mm:ss"
 *                 type: string
 *                 example: "2026-11-27 00:00:01"
 *               ToTime:
 *                 description: "YYYY-MM-DD, YYYY-MM-DD HH:mm, or YYYY-MM-DD HH:mm:ss"
 *                 type: string
 *                 example: "2026-12-04 23:59:59"
 *     responses:
 *       200:
 *         description: Success
 *         content:
 *           application/json:
 *             schema:
 *               type: object
 *               properties:
 *                 success:
 *                   type: boolean
 *                   example: true
 *                 message:
 *                   type: string
 *                   example: Success
 *                 data:
 *                   type: object
 *                   properties:
 *                     from:
 *                       type: string
 *                       example: "2026-11-18 10:00:00"
 *                     to:
 *                       type: string
 *                       example: "2026-12-04 23:59:59"
 *                     total_distance_km:
 *                       type: string
 *                       example: "42.35"
 *                     devices:
 *                       type: array
 *                       items:
 *                         type: object
 *                         properties:
 *                           device_id:
 *                             type: integer
 *                             example: 1052
 *                           vehicle_no:
 *                             type: string
 *                             example: DL12CS6645
 *                           running_duration:
 *                             type: string
 *                             example: "01:25:10"
 *                           idle_duration:
 *                             type: string
 *                             example: "00:08:33"
 *                           stop_duration:
 *                             type: string
 *                             example: "00:45:00"
 *                           inactive_duration:
 *                             type: string
 *                             example: "00:12:16"
 *                           total_distance_km:
 *                             type: string
 *                             example: "42.35"
 *                           Total:
 *                             type: number
 *                             example: 42.35
 *                           daily:
 *                             type: array
 *                             items:
 *                               type: object
 *                               properties:
 *                                 Date:
 *                                   type: string
 *                                   example: "2026-11-27T00:00:01"
 *                                 ToDate:
 *                                   type: string
 *                                   example: "2026-11-27T23:59:59"
 *                                 Distance:
 *                                   type: number
 *                                   example: 0
 *                                 running_duration:
 *                                   type: string
 *                                   example: "00:00:00"
 *                                 idle_duration:
 *                                   type: string
 *                                   example: "00:00:00"
 *                                 stop_duration:
 *                                   type: string
 *                                   example: "00:00:00"
 *                                 inactive_duration:
 *                                   type: string
 *                                   example: "23:59:59"
 *       400:
 *         description: Validation error
 *       404:
 *         description: No device found
 *       500:
 *         description: Server error
 */
reportsRoutes.post("/durationReports", Auth, durationReportController);

/**
 * @swagger
 * /api/report/durationDeviceDetail:
 *   post:
 *     summary: Day-wise duration and distance breakdown of one device, paginated, called when a device row is clicked
 *     tags: [Reports]
 *     security:
 *       - bearerAuth: []
 *     requestBody:
 *       required: true
 *       content:
 *         application/json:
 *           schema:
 *             type: object
 *             required: [userId, deviceId, FromTime, ToTime]
 *             properties:
 *               userId:
 *                 type: string
 *                 format: uuid
 *                 example: d20b5f31-6ddc-4345-9405-e19cc5a78697
 *               deviceId:
 *                 description: Exactly one device id.
 *                 type: array
 *                 items:
 *                   type: integer
 *                 example: [12]
 *               page:
 *                 type: integer
 *                 default: 1
 *                 example: 1
 *               limit:
 *                 description: Events per page (max 200).
 *                 type: integer
 *                 default: 50
 *                 example: 50
 *               FromTime:
 *                 description: "YYYY-MM-DD, YYYY-MM-DD HH:mm, or YYYY-MM-DD HH:mm:ss"
 *                 type: string
 *                 example: "2026-11-27 00:00:01"
 *               ToTime:
 *                 description: "YYYY-MM-DD, YYYY-MM-DD HH:mm, or YYYY-MM-DD HH:mm:ss"
 *                 type: string
 *                 example: "2026-12-04 23:59:59"
 *     responses:
 *       200:
 *         description: Success
 *         content:
 *           application/json:
 *             schema:
 *               type: object
 *               properties:
 *                 success:
 *                   type: boolean
 *                   example: true
 *                 message:
 *                   type: string
 *                   example: Success
 *                 data:
 *                   type: object
 *                   properties:
 *                     from:
 *                       type: string
 *                     to:
 *                       type: string
 *                     device_id:
 *                       type: integer
 *                       example: 12
 *                     vehicle_no:
 *                       type: string
 *                       example: DL8CAS3463
 *                     running_duration:
 *                       type: string
 *                       example: "01:25:10"
 *                     idle_duration:
 *                       type: string
 *                       example: "00:08:33"
 *                     stop_duration:
 *                       type: string
 *                       example: "00:45:00"
 *                     inactive_duration:
 *                       type: string
 *                       example: "00:12:16"
 *                     total_distance_km:
 *                       type: string
 *                       example: "42.35"
 *                     pagination:
 *                       type: object
 *                       properties:
 *                         page:
 *                           type: integer
 *                         limit:
 *                           type: integer
 *                         total:
 *                           type: integer
 *                         total_pages:
 *                           type: integer
 *                         has_next:
 *                           type: boolean
 *                         has_prev:
 *                           type: boolean
 *                     durations:
 *                       type: array
 *                       items:
 *                         type: object
 *                         properties:
 *                           Date:
 *                             type: string
 *                             example: "2026-11-27T00:00:01"
 *                           ToDate:
 *                             type: string
 *                             example: "2026-11-27T23:59:59"
 *                           Distance:
 *                             type: number
 *                             example: 0
 *                           running_duration:
 *                             type: string
 *                             example: "01:25:10"
 *                           idle_duration:
 *                             type: string
 *                             example: "00:08:33"
 *                           stop_duration:
 *                             type: string
 *                             example: "00:45:00"
 *                           inactive_duration:
 *                             type: string
 *                             example: "00:12:16"
 *       400:
 *         description: Validation error (exactly one deviceId is required)
 *       404:
 *         description: No device found
 *       500:
 *         description: Server error
 */
reportsRoutes.post("/durationDeviceDetail", Auth, durationDeviceDetailController);

/**
 * @swagger
 * /api/report/dayWiseDurationReport:
 *   post:
 *     summary: Day-wise duration and distance report across selected devices, paginated
 *     tags: [Reports]
 *     security:
 *       - bearerAuth: []
 *     requestBody:
 *       required: true
 *       content:
 *         application/json:
 *           schema:
 *             type: object
 *             required: [userId, FromTime, ToTime]
 *             properties:
 *               userId:
 *                 type: string
 *                 format: uuid
 *                 example: d20b5f31-6ddc-4345-9405-e19cc5a78697
 *               deviceId:
 *                 description: Optional. Array or comma separated device ids. If omitted, all devices of the user are returned.
 *                 type: array
 *                 items:
 *                   type: integer
 *                 example: [1052, 2892, 1021, 994, 3071, 2995, 999, 1064, 995]
 *               FromTime:
 *                 description: "YYYY-MM-DD, YYYY-MM-DD HH:mm, or YYYY-MM-DD HH:mm:ss"
 *                 type: string
 *                 example: "2026-08-01 00:00:01"
 *               ToTime:
 *                 description: "YYYY-MM-DD, YYYY-MM-DD HH:mm, or YYYY-MM-DD HH:mm:ss"
 *                 type: string
 *                 example: "2026-12-05 23:59:59"
 *               page:
 *                 description: Page number, starts from 1.
 *                 type: integer
 *                 default: 1
 *                 example: 1
 *               limit:
 *                 description: Rows per page (max 200).
 *                 type: integer
 *                 default: 50
 *                 example: 50
 *     responses:
 *       200:
 *         description: Success
 *         content:
 *           application/json:
 *             schema:
 *               type: object
 *               properties:
 *                 success:
 *                   type: boolean
 *                   example: true
 *                 message:
 *                   type: string
 *                   example: Success
 *                 data:
 *                   type: object
 *                   properties:
 *                     from:
 *                       type: string
 *                       example: "2026-08-01 00:00:01"
 *                     to:
 *                       type: string
 *                       example: "2026-12-05 23:59:59"
 *                     running_duration:
 *                       type: string
 *                       example: "12:45:10"
 *                     idle_duration:
 *                       type: string
 *                       example: "02:18:33"
 *                     stop_duration:
 *                       type: string
 *                       example: "18:45:00"
 *                     inactive_duration:
 *                       type: string
 *                       example: "04:12:16"
 *                     total_distance_km:
 *                       type: string
 *                       example: "342.85"
 *                     pagination:
 *                       type: object
 *                       properties:
 *                         page:
 *                           type: integer
 *                           example: 1
 *                         limit:
 *                           type: integer
 *                           example: 50
 *                         total:
 *                           type: integer
 *                           example: 1143
 *                         total_pages:
 *                           type: integer
 *                           example: 23
 *                         has_next:
 *                           type: boolean
 *                           example: true
 *                         has_prev:
 *                           type: boolean
 *                           example: false
 *                     durations:
 *                       type: array
 *                       items:
 *                         type: object
 *                         properties:
 *                           device_id:
 *                             type: integer
 *                             example: 1052
 *                           vehicle_no:
 *                             type: string
 *                             example: DL12CS6645
 *                           Date:
 *                             type: string
 *                             example: "2026-08-01T00:00:01"
 *                           ToDate:
 *                             type: string
 *                             example: "2026-08-01T23:59:59"
 *                           Distance:
 *                             type: number
 *                             example: 24.5
 *                           running_duration:
 *                             type: string
 *                             example: "01:25:10"
 *                           idle_duration:
 *                             type: string
 *                             example: "00:08:33"
 *                           stop_duration:
 *                             type: string
 *                             example: "00:45:00"
 *                           inactive_duration:
 *                             type: string
 *                             example: "21:41:16"
 *       400:
 *         description: Validation error
 *       404:
 *         description: No device found
 *       500:
 *         description: Server error
 */
reportsRoutes.post("/dayWiseDurationReport", Auth, dayWiseDurationReportController);

/**
 * @swagger
 * /api/report/overspeedReports:
 *   post:
 *     summary: Overspeed summary per device, against the speed limit saved in Vehicle Master
 *     tags: [Reports]
 *     security:
 *       - bearerAuth: []
 *     requestBody:
 *       required: true
 *       content:
 *         application/json:
 *           schema:
 *             type: object
 *             required: [userId, fromDate, toDate]
 *             properties:
 *               userId: { type: string, format: uuid }
 *               deviceId: { type: array, items: { type: integer }, example: [15], description: "Optional. If omitted, all devices of the user" }
 *               timeDuration: { type: number, default: 0, description: "Minimum overspeed duration in minutes" }
 *               fromDate: { type: string, example: "2026-12-30 00:00:00" }
 *               toDate: { type: string, example: "2026-12-30 23:59:59" }
 *     responses:
 *       200: { description: "devices (limit, count, duration, max speed) and vehicles_without_limit" }
 *       400: { description: Validation error }
 *       403: { description: Access denied }
 *       404: { description: No device found }
 */
reportsRoutes.post("/overspeedReports", Auth, overspeedReportController);

/**
 * @swagger
 * /api/report/overspeedDeviceDetail:
 *   post:
 *     summary: Overspeed events of one device (start and end time/place, duration, distance, max speed), paginated
 *     tags: [Reports]
 *     security:
 *       - bearerAuth: []
 *     requestBody:
 *       required: true
 *       content:
 *         application/json:
 *           schema:
 *             type: object
 *             required: [userId, deviceId, fromDate, toDate]
 *             properties:
 *               userId: { type: string, format: uuid }
 *               deviceId: { type: array, items: { type: integer }, example: [15], description: Exactly one device id }
 *               timeDuration: { type: number, default: 0 }
 *               page: { type: integer, default: 1 }
 *               limit: { type: integer, default: 50, description: Events per page (max 200) }
 *               fromDate: { type: string, example: "2026-12-30 00:00:00" }
 *               toDate: { type: string, example: "2026-12-30 23:59:59" }
 *     responses:
 *       200: { description: Overspeed events }
 *       400: { description: Validation error }
 *       403: { description: Access denied }
 *       404: { description: No device found }
 */
reportsRoutes.post("/overspeedDeviceDetail", Auth, overspeedDeviceDetailController);

export default reportsRoutes;