import ResponseService from "../../utils/httpService.js";
import { respond } from "../../utils/portalHelpers.js";
import * as svc from "../../services/supportReportService/supportTeamService.js";

/** Lists configured support group roles. */
export const GetSupportGroupList = async (req, res) => {
  try {
    return ResponseService.success(res, "Support groups fetched", await svc.getSupportGroupList(req.actor));
  } catch (err) {
    return ResponseService.error(res, err.message);
  }
};

/** Lists support members under a specific role. */
export const GetSupportMemberList = async (req, res) => {
  try {
    return ResponseService.success(res, "Support members fetched", await svc.getSupportMemberList(req.params.roleId, req.actor));
  } catch (err) {
    return ResponseService.error(res, err.message);
  }
};

/** Fetches a single support member by ID. */
export const GetSupportMemberDataFromId = async (req, res) => {
  try {
    return ResponseService.success(res, "Support member fetched", await svc.getSupportMemberById(req.params.supportId, req.actor));
  } catch (err) {
    return ResponseService.error(res, err.message);
  }
};

/** Adds a new support team member. */
export const AddSupportMember = async (req, res) => {
  try {
    return respond(res, await svc.addSupportMember(req.body, req.actor));
  } catch (err) {
    return ResponseService.error(res, err.message);
  }
};

/** Updates an existing support team member. */
export const UpdateSupportMember = async (req, res) => {
  try {
    return respond(res, await svc.updateSupportMember(req.body, req.actor));
  } catch (err) {
    return ResponseService.error(res, err.message);
  }
};

/** Soft-deletes a support team member. */
export const DeleteSupportMember = async (req, res) => {
  try {
    return respond(res, await svc.deleteSupportMember(req.params.supportId, req.actor));
  } catch (err) {
    return ResponseService.error(res, err.message);
  }
};
