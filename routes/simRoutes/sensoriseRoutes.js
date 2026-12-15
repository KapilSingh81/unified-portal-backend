import { Router } from "express";
import { portalAuth } from "../../middleware/portalAuth.js";
import * as ctrl from "../../controller/simController/sensoriseController.js";

const router = Router();
router.use(...portalAuth);

/**
 * @swagger
 * tags:
 *   name: Sensorise
 *   description: Sensorise token generation, SIM status lookup, and commercial activation APIs
 */

/**
 * @swagger
 * /api/Sensorise/GenerateAccessKey:
 *   get:
 *     summary: Generate a Sensorise HMAC-SHA512 API access key
 *     tags: [Sensorise]
 *     security:
 *       - bearerAuth: []
 *     responses:
 *       200:
 *         description: Access key generated
 *       401:
 *         description: Unauthorized
 *       500:
 *         description: Internal server error
 */
router.get("/GenerateAccessKey", ctrl.GenerateAccessKey);

/**
 * @swagger
 * /api/Sensorise/GenerateAccessToken/{accessKey}:
 *   get:
 *     summary: Generate a Sensorise API access token from an access key
 *     tags: [Sensorise]
 *     security:
 *       - bearerAuth: []
 *     parameters:
 *       - in: path
 *         name: accessKey
 *         required: true
 *         schema:
 *           type: string
 *     responses:
 *       200:
 *         description: Sensorise token generated
 *       401:
 *         description: Unauthorized
 *       500:
 *         description: Internal server error
 */
router.get("/GenerateAccessToken/:accessKey", ctrl.GenerateAccessToken);

/**
 * @swagger
 * /api/Sensorise/GetSensoSimInfoV1/{accessKey}:
 *   post:
 *     summary: Query Sensorise SIM information (QA v1)
 *     tags: [Sensorise]
 *     security:
 *       - bearerAuth: []
 *     parameters:
 *       - in: path
 *         name: accessKey
 *         required: true
 *         schema:
 *           type: string
 *       - in: query
 *         name: apiToken
 *         required: false
 *         schema:
 *           type: string
 *     requestBody:
 *       required: true
 *       content:
 *         application/json:
 *           schema:
 *             type: object
 *             properties:
 *               iccids:
 *                 type: array
 *                 items:
 *                   type: string
 *                 example: ["89910009012345678901"]
 *     responses:
 *       200:
 *         description: Sensorise SIM info fetched
 *       401:
 *         description: Unauthorized
 *       500:
 *         description: Internal server error
 */
router.post("/GetSensoSimInfoV1/:accessKey", ctrl.GetSensoSimInfoV1);

/**
 * @swagger
 * /api/Sensorise/GetSensoSimInfoV2/{accessKey}:
 *   post:
 *     summary: Query Sensorise SIM information (QA v2)
 *     tags: [Sensorise]
 *     security:
 *       - bearerAuth: []
 *     parameters:
 *       - in: path
 *         name: accessKey
 *         required: true
 *         schema:
 *           type: string
 *       - in: query
 *         name: apiToken
 *         required: false
 *         schema:
 *           type: string
 *     requestBody:
 *       required: true
 *       content:
 *         application/json:
 *           schema:
 *             type: object
 *             properties:
 *               iccids:
 *                 type: array
 *                 items:
 *                   type: string
 *                 example: ["89910009012345678901"]
 *     responses:
 *       200:
 *         description: Sensorise SIM info fetched
 *       401:
 *         description: Unauthorized
 *       500:
 *         description: Internal server error
 */
router.post("/GetSensoSimInfoV2/:accessKey", ctrl.GetSensoSimInfoV2);

/**
 * @swagger
 * /api/Sensorise/GetSensoSimInfoV2_Sky:
 *   post:
 *     summary: Query Sensorise SIM information using Skylabs PRO token (v2)
 *     tags: [Sensorise]
 *     security:
 *       - bearerAuth: []
 *     parameters:
 *       - in: query
 *         name: relationId
 *         required: false
 *         schema:
 *           type: string
 *     requestBody:
 *       required: true
 *       content:
 *         application/json:
 *           schema:
 *             type: object
 *             properties:
 *               iccids:
 *                 type: array
 *                 items:
 *                   type: string
 *                 example: ["89910009012345678901"]
 *     responses:
 *       200:
 *         description: Sensorise SIM info fetched
 *       401:
 *         description: Unauthorized or Sensorise API token not found
 *       500:
 *         description: Internal server error
 */
router.post("/GetSensoSimInfoV2_Sky", ctrl.GetSensoSimInfoV2_Sky);

/**
 * @swagger
 * /api/Sensorise/GetSensoSimInfoV2_Acute:
 *   post:
 *     summary: Query Sensorise SIM information using Acute PROD token (v2)
 *     tags: [Sensorise]
 *     security:
 *       - bearerAuth: []
 *     parameters:
 *       - in: query
 *         name: relationId
 *         required: false
 *         schema:
 *           type: string
 *     requestBody:
 *       required: true
 *       content:
 *         application/json:
 *           schema:
 *             type: object
 *             properties:
 *               iccids:
 *                 type: array
 *                 items:
 *                   type: string
 *                 example: ["89910009012345678901"]
 *     responses:
 *       200:
 *         description: Sensorise SIM info fetched
 *       401:
 *         description: Unauthorized or Sensorise API token not found
 *       500:
 *         description: Internal server error
 */
router.post("/GetSensoSimInfoV2_Acute", ctrl.GetSensoSimInfoV2_Acute);

/**
 * @swagger
 * /api/Sensorise/ModifySimInformationBySkylabs/{sky_key}:
 *   get:
 *     summary: Batch sync pending Sensorise SIMs configured under Skylabs key
 *     tags: [Sensorise]
 *     security:
 *       - bearerAuth: []
 *     parameters:
 *       - in: path
 *         name: sky_key
 *         required: true
 *         schema:
 *           type: string
 *     responses:
 *       200:
 *         description: Sensorise SIMs updated or none pending
 *       400:
 *         description: Sensorise checkSIMBulk failed
 *       401:
 *         description: Unauthorized, invalid key, or today's PROD token not found
 *       500:
 *         description: Internal server error
 */
router.get("/ModifySimInformationBySkylabs/:sky_key", ctrl.ModifySimInformationBySkylabs);

/**
 * @swagger
 * /api/Sensorise/GenerateCommercialActivation:
 *   post:
 *     summary: Trigger Sensorise commercial activation from raw createCCO payload
 *     tags: [Sensorise]
 *     security:
 *       - bearerAuth: []
 *     requestBody:
 *       required: true
 *       content:
 *         application/json:
 *           schema:
 *             type: object
 *             properties:
 *               action:
 *                 type: string
 *                 example: "Commercial Activation"
 *               ccoEntity:
 *                 type: array
 *                 items:
 *                   type: object
 *               mkycEntity:
 *                 type: array
 *                 items:
 *                   type: object
 *     responses:
 *       200:
 *         description: Commercial activation submitted
 *       400:
 *         description: Sensorise createCCO request error
 *       401:
 *         description: Unauthorized or today's Sensorise PRO token not found
 *       500:
 *         description: Internal server error
 */
router.post("/GenerateCommercialActivation", ctrl.GenerateCommercialActivation);

/**
 * @swagger
 * /api/Sensorise/GenerateCommercialActivationSingle:
 *   post:
 *     summary: Trigger Sensorise commercial activation for a single ICCID
 *     tags: [Sensorise]
 *     security:
 *       - bearerAuth: []
 *     requestBody:
 *       required: true
 *       content:
 *         application/json:
 *           schema:
 *             type: object
 *             required: [iccid]
 *             properties:
 *               iccid:
 *                 type: string
 *                 example: "89910009012345678901"
 *     responses:
 *       200:
 *         description: Commercial activation submitted
 *       400:
 *         description: Sensorise createCCO request error
 *       401:
 *         description: Unauthorized or today's Sensorise PRO token not found
 *       500:
 *         description: Internal server error
 */
router.post("/GenerateCommercialActivationSingle", ctrl.GenerateCommercialActivationSingle);

/**
 * @swagger
 * /api/Sensorise/GenerateCommercialActivationBulk:
 *   post:
 *     summary: Trigger Sensorise commercial activation for an array of ICCIDs
 *     tags: [Sensorise]
 *     security:
 *       - bearerAuth: []
 *     requestBody:
 *       required: true
 *       content:
 *         application/json:
 *           schema:
 *             type: object
 *             required: [iccid]
 *             properties:
 *               iccid:
 *                 type: array
 *                 items:
 *                   type: string
 *                 example: ["89910009012345678901", "89910009012345678902"]
 *     responses:
 *       200:
 *         description: Commercial activation submitted
 *       400:
 *         description: Sensorise createCCO request error
 *       401:
 *         description: Unauthorized or today's Sensorise PRO token not found
 *       500:
 *         description: Internal server error
 */
router.post("/GenerateCommercialActivationBulk", ctrl.GenerateCommercialActivationBulk);

/**
 * @swagger
 * /api/Sensorise/UpdateCommercialActivationStatus/{srid}:
 *   get:
 *     summary: Sync Sensorise commercial activation status by SRID
 *     tags: [Sensorise]
 *     security:
 *       - bearerAuth: []
 *     parameters:
 *       - in: path
 *         name: srid
 *         required: true
 *         schema:
 *           type: string
 *     responses:
 *       200:
 *         description: Commercial activation status updated
 *       401:
 *         description: Unauthorized or today's Sensorise PRO token not found
 *       404:
 *         description: Sensorise request not found
 *       500:
 *         description: Internal server error
 */
router.get("/UpdateCommercialActivationStatus/:srid", ctrl.UpdateCommercialActivationStatus);

/**
 * @swagger
 * /api/Sensorise/GetCommercialActivationList:
 *   get:
 *     summary: List Sensorise commercial activation parent and child records
 *     tags: [Sensorise]
 *     security:
 *       - bearerAuth: []
 *     responses:
 *       200:
 *         description: Commercial activations fetched
 *       401:
 *         description: Unauthorized
 *       500:
 *         description: Internal server error
 */
router.get("/GetCommercialActivationList", ctrl.GetCommercialActivationList);

export default router;
