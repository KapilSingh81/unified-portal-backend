import ResponseService from "../../utils/httpService.js";
import { respond } from "../../utils/portalHelpers.js";
import * as svc from "../../services/supportReportService/userComplaintService.js";

const fetchComplaintDashboard = (mode, label) => async (req, res) => {
  try {
    return ResponseService.success(res, label, await svc.getComplaintDashboard(req.body, req.actor, mode));
  } catch (err) {
    return ResponseService.error(res, err.message);
  }
};

/** Creates a new user support complaint ticket. */
export const NewComplaintRequest = async (req, res) => {
  try {
    return respond(res, await svc.newComplaintRequest(req.body, req.actor));
  } catch (err) {
    return ResponseService.error(res, err.message);
  }
};

export const ComplaintDashboard = fetchComplaintDashboard("v1", "Complaint dashboard fetched");
export const ComplaintDashboardV2 = fetchComplaintDashboard("v2", "Complaint dashboard V2 fetched");
export const ComplaintDashboardUser = fetchComplaintDashboard("user_v1", "User complaint dashboard fetched");
export const ComplaintDashboardUserV2 = fetchComplaintDashboard("user_v2", "User complaint dashboard V2 fetched");

/** Assigns a complaint ticket to a support user. */
export const AssignComplaint = async (req, res) => {
  try {
    return respond(res, await svc.assignComplaint(req.body, req.actor));
  } catch (err) {
    return ResponseService.error(res, err.message);
  }
};

/** Submits a new complaint resolution response. */
export const ComplaintResponse = async (req, res) => {
  try {
    return respond(res, await svc.complaintResponse(req.body, req.actor, 1));
  } catch (err) {
    return ResponseService.error(res, err.message);
  }
};

/** Updates an existing complaint resolution response. */
export const OldComplaintRequest = async (req, res) => {
  try {
    return respond(res, await svc.complaintResponse(req.body, req.actor, 0));
  } catch (err) {
    return ResponseService.error(res, err.message);
  }
};

/** Lists support team members visible to the user. */
export const GetSupportTeamList = async (req, res) => {
  try {
    return ResponseService.success(res, "Support team fetched", await svc.getSupportTeamList(req.actor));
  } catch (err) {
    return ResponseService.error(res, err.message);
  }
};
