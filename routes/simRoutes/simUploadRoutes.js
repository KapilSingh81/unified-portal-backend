import { Router } from "express";
import { portalAuth } from "../../middleware/portalAuth.js";
import { excelUpload } from "../../utils/portalHelpers.js";
import * as ctrl from "../../controller/simController/simUploadController.js";

const router = Router();
router.use(...portalAuth);

/**
 * @swagger
 * tags:
 *   name: SIM Upload
 *   description: Bulk SIM status Excel upload APIs
 */

/**
 * @swagger
 * /api/UploadSimData/UploadSimData:
 *   post:
 *     summary: Upload Sensorise SIM inventory/status Excel data for a user
 *     tags: [SIM Upload]
 *     security:
 *       - bearerAuth: []
 *     parameters:
 *       - in: query
 *         name: user_id
 *         required: false
 *         schema:
 *           type: string
 *           format: uuid
 *         description: Target owner user ID (defaults to authenticated user; can also be passed in form-data)
 *     requestBody:
 *       required: true
 *       content:
 *         multipart/form-data:
 *           schema:
 *             type: object
 *             required: [file]
 *             properties:
 *               file:
 *                 type: string
 *                 format: binary
 *               user_id:
 *                 type: string
 *                 format: uuid
 *     responses:
 *       201:
 *         description: Data Saved
 *       400:
 *         description: Excel file is required or no SIM data rows found in file
 *       401:
 *         description: Unauthorized
 *       500:
 *         description: Internal server error
 */
router.post("/UploadSimData", excelUpload.single("file"), ctrl.UploadSimData);

export default router;
