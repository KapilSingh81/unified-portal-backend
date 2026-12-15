import ResponseService from "../../utils/httpService.js";
import * as svc from "../../services/masterService/branchMasterService.js";

/** Lists all active branches. */
export const GetAllBranches = async (req, res) => {
  try {
    return ResponseService.success(res, "Branches fetched successfully", await svc.getAllBranches(req.actor.companyId));
  } catch (err) {
    return ResponseService.error(res, err.message);
  }
};

/** Fetches a branch by ID. */
export const GetBranchById = async (req, res) => {
  try {
    const branch = await svc.getBranchById(req.params.id, req.actor.companyId);
    if (!branch) return ResponseService.notFound(res, "Branch not found");
    return ResponseService.success(res, "Branch fetched successfully", branch);
  } catch (err) {
    return ResponseService.error(res, err.message);
  }
};

/** Creates a branch master record. */
export const AddBranch = async (req, res) => {
  try {
    const branch = await svc.addBranch(req.body, req.actor);
    return ResponseService.created(res, branch, "Branch created successfully");
  } catch (err) {
    return ResponseService.error(res, err.message);
  }
};

/** Updates a branch master record. */
export const UpdateBranch = async (req, res) => {
  try {
    const branch = await svc.updateBranch(req.body, req.actor);
    if (!branch) return ResponseService.notFound(res, "Branch not found");
    return ResponseService.success(res, "Branch updated successfully", branch);
  } catch (err) {
    return ResponseService.error(res, err.message);
  }
};

/** Soft-deletes a branch master record. */
export const DeleteBranch = async (req, res) => {
  try {
    const ok = await svc.deleteBranch(req.params.id, req.actor);
    if (!ok) return ResponseService.notFound(res, "Branch not found");
    return ResponseService.success(res, "Branch deleted successfully");
  } catch (err) {
    return ResponseService.error(res, err.message);
  }
};
