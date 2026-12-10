import { Router } from "express";
import { portalAuth } from "../../middleware/portalAuth.js";
import * as ctrl from "../../controller/supportReportController/userComplaintController.js";

const router = Router();
router.use(...portalAuth);

router.post("/NewComplaintRequest", ctrl.NewComplaintRequest);
router.post("/ComplaintDashboard", ctrl.ComplaintDashboard);
router.post("/ComplaintDashboardV2", ctrl.ComplaintDashboardV2);
router.post("/ComplaintDashboardUser", ctrl.ComplaintDashboardUser);
router.post("/ComplaintDashboardUserV2", ctrl.ComplaintDashboardUserV2);
router.post("/AssignComplaint", ctrl.AssignComplaint);
router.post("/ComplaintResponse", ctrl.ComplaintResponse);
router.post("/OldComplaintRequest", ctrl.OldComplaintRequest);
router.post("/GetSupportTeamList", ctrl.GetSupportTeamList);

export default router;
