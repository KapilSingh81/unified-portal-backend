import { Router } from "express";
import { portalAuth } from "../../middleware/portalAuth.js";
import * as ctrl from "../../controller/supportReportController/supportTeamController.js";

const router = Router();
router.use(...portalAuth);

router.get("/GetSupportGroupList", ctrl.GetSupportGroupList);
router.get("/GetSupportMemberList/:roleId", ctrl.GetSupportMemberList);
router.get("/GetSupportMemberDataFromId/:supportId", ctrl.GetSupportMemberDataFromId);
router.post("/AddSupportMember", ctrl.AddSupportMember);
router.post("/UpdateSupportMember", ctrl.UpdateSupportMember);
router.get("/DeleteSupportMember/:supportId", ctrl.DeleteSupportMember);

export default router;
