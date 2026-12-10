import ResponseService from "../../utils/httpService.js";
import { respond } from "../../utils/portalHelpers.js";
import * as svc from "../../services/accountService/profileService.js";

/** Fetches company-scoped home dashboard device summary metrics. */
export const HomeDeviceSummary = async (req, res) => {
  try {
    const targetUserId = req.body.userId || req.body.UserId || req.query.userId || null;
    return respond(res, await svc.getHomeDeviceSummary(req.actor, targetUserId));
  } catch (err) {
    return ResponseService.error(res, err.message);
  }
};

/** Fetches a user's business profile. */
export const GetUserProfileList = async (req, res) => {
  try {
    const targetUserId = req.body.userId || req.body.UserId || req.body.user_id || req.actor.userId;
    const data = await svc.getUserProfileList(targetUserId, req.actor);
    if (!data) return ResponseService.notFound(res, "Profile not found");
    return ResponseService.success(res, "Profile fetched successfully", data);
  } catch (err) {
    return ResponseService.error(res, err.message);
  }
};

/** Updates user profile metadata. */
export const UpdateUserProfile = async (req, res) => {
  try {
    return respond(res, await svc.updateUserProfile(req.body, req.actor));
  } catch (err) {
    return ResponseService.error(res, err.message);
  }
};

/** Updates user profile avatar/image path. */
export const UpdateUserProfileImage = async (req, res) => {
  try {
    return respond(res, await svc.updateUserProfileImage(req.body, req.actor));
  } catch (err) {
    return ResponseService.error(res, err.message);
  }
};

/** Sends email verification OTP. */
export const SendEmailOTP = async (req, res) => {
  try {
    const targetUserId = req.body.userId || req.body.user_id || req.actor.userId;
    return respond(res, await svc.sendEmailOtp(targetUserId, req.actor));
  } catch (err) {
    return ResponseService.error(res, err.message);
  }
};

/** Verifies email OTP. */
export const VerifyEmailOTP = async (req, res) => {
  try {
    return respond(res, await svc.verifyEmailOtp(req.body, req.actor));
  } catch (err) {
    return ResponseService.error(res, err.message);
  }
};

/** Sends mobile verification OTP. */
export const SendMobileOTP = async (req, res) => {
  try {
    const targetUserId = req.body.userId || req.body.user_id || req.actor.userId;
    return respond(res, await svc.sendMobileOtp(targetUserId, req.actor));
  } catch (err) {
    return ResponseService.error(res, err.message);
  }
};

/** Fetches current user's whitelist configuration. */
export const GetWhiteListingSelf = async (req, res) => {
  try {
    const data = await svc.getWhiteListingSelf(req.actor);
    return ResponseService.success(res, "Whitelist profile fetched successfully", data);
  } catch (err) {
    return ResponseService.error(res, err.message);
  }
};

/** Updates current user's whitelist configuration. */
export const UpdateWhiteListingSelf = async (req, res) => {
  try {
    return respond(res, await svc.updateWhiteListingSelf(req.body, req.actor));
  } catch (err) {
    return ResponseService.error(res, err.message);
  }
};

/** Updates user Razorpay credentials. */
export const UpdateUserRazorPayData = async (req, res) => {
  try {
    return respond(res, await svc.updateUserRazorPayData(req.body, req.actor));
  } catch (err) {
    return ResponseService.error(res, err.message);
  }
};
