import { Router } from "express";
import { portalAuth } from "../../middleware/portalAuth.js";
import * as ctrl from "../../controller/simController/sensoriseController.js";

const router = Router();
router.use(...portalAuth);

router.get("/GenerateAccessKey", ctrl.GenerateAccessKey);
router.get("/GenerateAccessToken/:accessKey", ctrl.GenerateAccessToken);
router.post("/GetSensoSimInfoV1/:accessKey", ctrl.GetSensoSimInfoV1);
router.post("/GetSensoSimInfoV2/:accessKey", ctrl.GetSensoSimInfoV2);
router.post("/GetSensoSimInfoV2_Sky", ctrl.GetSensoSimInfoV2_Sky);
router.post("/GetSensoSimInfoV2_Acute", ctrl.GetSensoSimInfoV2_Acute);
router.get("/ModifySimInformationBySkylabs/:sky_key", ctrl.ModifySimInformationBySkylabs);
router.post("/GenerateCommercialActivation", ctrl.GenerateCommercialActivation);
router.post("/GenerateCommercialActivationSingle", ctrl.GenerateCommercialActivationSingle);
router.post("/GenerateCommercialActivationBulk", ctrl.GenerateCommercialActivationBulk);
router.get("/UpdateCommercialActivationStatus/:srid", ctrl.UpdateCommercialActivationStatus);
router.get("/GetCommercialActivationList", ctrl.GetCommercialActivationList);

export default router;
