import crypto from "crypto";
import { QueryTypes } from "sequelize";
import { sequelize } from "../../config/db.config.js";
import {
  userModel,
  user_profile,
  user_wallets,
  user_otp,
  taisys_default_ip_mobile,
  user_razor_log,
} from "../../models/index.js";
import { saveUploadedAsset, sendSms } from "../../utils/portalHelpers.js";

const UPLOAD_BASE_URL = process.env.UPLOAD_BASE_URL || "/Uploads";

const ensureUserProfile = async (user) => {
  const [profile] = await user_profile.findOrCreate({
    where: { user_id: user.id },
    defaults: {
      user_id: user.id,
      company_id: user.company_id,
      updated_by: user.id,
      updated_on: new Date(),
    },
  });
  return profile;
};

/** Company/user home device status counts summary. */
export const getHomeDeviceSummary = async (actor, targetUserId = null) => {
  const filters = ["d.is_deleted = 0"];
  const replacements = {};
  if (!actor.isSuperAdmin) {
    filters.push("d.company_id = :companyId");
    replacements.companyId = actor.companyId;
  }
  const userId = targetUserId || (!actor.isAdmin ? actor.userId : null);
  if (userId) {
    filters.push("(d.user_id = :userId OR d.assigned_by_user_id = :userId)");
    replacements.userId = userId;
  }

  const [counts] = await sequelize.query(
    `SELECT COUNT(*) AS Total_Devices,
            SUM(CASE WHEN UPPER(ISNULL(s.Card_Status, '')) = 'ACTIVE' THEN 1 ELSE 0 END) AS Active_Devices,
            SUM(CASE WHEN UPPER(ISNULL(s.Card_Status, '')) = 'SUSPENDED' THEN 1 ELSE 0 END) AS Suspended_Devices,
            SUM(CASE WHEN UPPER(ISNULL(s.Card_Status, '')) = 'EXPIRED' THEN 1 ELSE 0 END) AS Expired_Devices
     FROM portal_device_master d
     INNER JOIN sim_status_sensorise s ON d.iccid = s.SIM_No
     WHERE ${filters.join(" AND ")}`,
    { replacements, type: QueryTypes.SELECT }
  );

  const total = Number(counts?.Total_Devices || 0);
  const active = Number(counts?.Active_Devices || 0);
  const suspended = Number(counts?.Suspended_Devices || 0);
  const expired = Number(counts?.Expired_Devices || 0);
  const other = Math.max(0, total - active - suspended - expired);

  return {
    status: 200,
    message: "Home device summary fetched",
    data: {
      Total_Devices: String(total),
      Active_Devices: String(active),
      Suspended_Devices: String(suspended),
      Expired_Devices: String(expired),
      Other_Devices: String(other),
    },
  };
};

/** Fetches profile + company/role/wallet info for a company user. */
export const getUserProfileList = async (targetUserId, actor) => {
  const userId = targetUserId || actor.userId;
  const companyFilter = actor.isSuperAdmin ? "" : "AND u.company_id = :companyId";
  const rows = await sequelize.query(
    `SELECT u.id AS user_id, u.company_id, c.name AS company_name, u.role_id, r.name AS role_name,
            u.user_name, u.first_name, u.last_name, u.email, u.contact, u.status, u.is_subchild_create,
            up.org_name, up.gst_no, up.pan_no, up.address, up.pin_code,
            up.pk_city_id, d.district_name AS city_name,
            up.pk_state_id, s.StateName AS state_name,
            ISNULL(up.mobile_verified, 0) AS mobile_verified,
            ISNULL(up.email_verified, 0) AS email_verified,
            up.razor_pay_code, ISNULL(up.razor_pay_status, 1) AS razor_pay_status,
            CASE WHEN up.profile_image_path IS NULL OR up.profile_image_path = '' OR up.profile_image_path = '#'
                 THEN '#' ELSE CONCAT(:uploadBase, '/Profile/', up.profile_image_path) END AS profile_image_path
     FROM user_master u
     LEFT JOIN company_master c ON u.company_id = c.id
     LEFT JOIN role_master r ON u.role_id = r.id
     LEFT JOIN user_profile up ON u.id = up.user_id
     LEFT JOIN district_master d ON up.pk_city_id = d.district_id
     LEFT JOIN State_Master s ON up.pk_state_id = s.StateId
     WHERE u.is_deleted = 0 AND u.id = :userId ${companyFilter}`,
    { replacements: { userId, companyId: actor.companyId, uploadBase: UPLOAD_BASE_URL }, type: QueryTypes.SELECT }
  );
  const profile = rows[0];
  if (!profile) return null;
  const wallet = await user_wallets.findOne({ where: { user_id: userId }, raw: true });
  return { ...profile, wallets: wallet || null };
};

export const updateUserProfile = async (dto, actor) => {
  const targetId = dto.user_id || actor.userId;
  const user = await userModel.findOne({ where: { id: targetId, is_deleted: false } });
  if (!user) return { status: 404, message: "User not found" };
  if (!actor.isSuperAdmin && user.company_id !== actor.companyId) {
    return { status: 403, message: "Access denied" };
  }
  if (!actor.isAdmin && targetId !== actor.userId) {
    return { status: 403, message: "Access denied" };
  }

  await user.update({
    first_name: dto.first_name ?? dto.FirstName ?? user.first_name,
    last_name: dto.last_name ?? dto.LastName ?? user.last_name,
    contact: dto.contact ?? dto.Contact ?? user.contact,
    email: dto.email ?? dto.Email ?? user.email,
  });

  const profile = await ensureUserProfile(user);
  await profile.update({
    org_name: dto.org_name ?? dto.OrgName ?? profile.org_name,
    gst_no: dto.gst_no ?? dto.GSTNo ?? profile.gst_no,
    pan_no: dto.pan_no ?? dto.PANNo ?? profile.pan_no,
    address: dto.address ?? dto.Address ?? profile.address,
    pk_state_id: dto.pk_state_id !== undefined ? dto.pk_state_id : profile.pk_state_id,
    pk_city_id: dto.pk_city_id !== undefined ? dto.pk_city_id : profile.pk_city_id,
    pin_code: dto.pin_code ?? dto.PinCode ?? profile.pin_code,
    updated_by: actor.userId,
    updated_on: new Date(),
  });

  return { status: 200, message: "Profile updated successfully", data: { user_id: user.id, profile } };
};

export const updateUserProfileImage = async (dto, actor) => {
  const targetId = dto.user_id || actor.userId;
  const user = await userModel.findOne({ where: { id: targetId, is_deleted: false } });
  if (!user) return { status: 404, message: "User not found" };
  if (!actor.isSuperAdmin && user.company_id !== actor.companyId) {
    return { status: 403, message: "Access denied" };
  }
  const fileName = saveUploadedAsset(dto.ImagePath || dto.imagePath, "Profile", "Profile", ".jpg") || "#";
  const profile = await ensureUserProfile(user);
  await profile.update({ profile_image_path: fileName, updated_by: actor.userId, updated_on: new Date() });
  return { status: 200, message: "Profile image updated successfully", data: { profile_image_path: fileName } };
};

export const sendEmailOtp = async (targetUserId, actor) => {
  const user = await userModel.findOne({ where: { id: targetUserId || actor.userId, is_deleted: false } });
  if (!user || !user.email) return { status: 404, message: "User or email not found" };
  const otp = String(crypto.randomInt(100000, 999999));
  const now = new Date();
  await user_otp.create({
    otp_id: crypto.randomUUID(),
    otp_type: "email",
    otp_on: user.email,
    otp,
    created_on: now,
    updated_on: now,
    opt_status: 0,
    user_id: user.id,
    company_id: user.company_id,
  });
  return { status: 200, message: "Email OTP generated", data: { otp_on: user.email } };
};

export const verifyEmailOtp = async ({ user_id, otp }, actor) => {
  const targetId = user_id || actor.userId;
  const user = await userModel.findOne({ where: { id: targetId, status: true, is_deleted: false } });
  if (!user) return { status: 404, message: "User not found" };

  const record = await user_otp.findOne({
    where: { user_id: user.id, otp: String(otp), opt_status: 0 },
    order: [["created_on", "DESC"]],
  });
  if (!record) return { status: 400, message: "Invalid OTP" };

  await record.update({ opt_status: 1, updated_on: new Date() });
  const profile = await ensureUserProfile(user);
  await profile.update({ email_verified: true, updated_by: actor.userId, updated_on: new Date() });
  return { status: 200, message: "Email verified successfully" };
};

export const sendMobileOtp = async (targetUserId, actor) => {
  const user = await userModel.findOne({ where: { id: targetUserId || actor.userId, is_deleted: false } });
  if (!user || !user.contact) return { status: 404, message: "User or mobile not found" };
  const otp = String(crypto.randomInt(100000, 999999));
  const now = new Date();
  await user_otp.create({
    otp_id: crypto.randomUUID(),
    otp_type: "mobile",
    otp_on: user.contact,
    otp,
    created_on: now,
    updated_on: now,
    opt_status: 0,
    user_id: user.id,
    company_id: user.company_id,
  });
  await sendSms(user.contact, `Your OTP for verification is ${otp}`);
  return { status: 200, message: "Mobile OTP sent" };
};

export const getWhiteListingSelf = async (actor) => {
  const rows = await sequelize.query(
    `SELECT a.fk_user_id, a.company_id, a.IP1, a.IP2, a.IP3, a.IP4, a.last_updated,
            a.Mob_1, a.Mob_2, a.Mob_3, a.Mob_4,
            up.org_name, r.name AS role_name, u.user_name
     FROM taisys_default_ip_mobile a
     LEFT JOIN user_master u ON a.fk_user_id = u.id
     LEFT JOIN user_profile up ON u.id = up.user_id
     LEFT JOIN role_master r ON u.role_id = r.id
     WHERE a.fk_user_id = :userId AND a.company_id = :companyId`,
    { replacements: { userId: actor.userId, companyId: actor.companyId }, type: QueryTypes.SELECT }
  );
  return rows[0] || null;
};

export const updateWhiteListingSelf = async (dto, actor) => {
  if (!dto.Mob_2) return { status: 400, message: "Mob_2 is required" };

  const payload = {
    company_id: actor.companyId,
    IP1: dto.IP1 || "device.gpssoftware.in",
    IP2: dto.IP2 || "aisdevice.hawkeyeway.com",
    IP3: dto.IP3 || "Siwi.in",
    IP4: dto.IP4 || "tracking.livepin.in",
    Mob_1: dto.Mob_1 || "9266753852",
    Mob_2: String(dto.Mob_2),
    Mob_3: dto.Mob_3 || null,
    Mob_4: dto.Mob_4 || null,
    last_updated: new Date(),
    fk_user_id: actor.userId,
  };

  const existing = await taisys_default_ip_mobile.findOne({ where: { fk_user_id: actor.userId } });
  if (existing) {
    await existing.update(payload);
    return { status: 200, message: "Whitelist profile updated", data: existing };
  }
  const created = await taisys_default_ip_mobile.create(payload);
  return { status: 200, message: "Whitelist profile saved", data: created };
};

export const updateUserRazorPayData = async (dto, actor) => {
  const targetUserId = dto.user_id || actor.userId;
  const user = await userModel.findOne({ where: { id: targetUserId, is_deleted: false } });
  if (!user) return { status: 404, message: "User not found" };
  if (!actor.isSuperAdmin && user.company_id !== actor.companyId) {
    return { status: 403, message: "Access denied" };
  }

  const now = new Date();
  const profile = await ensureUserProfile(user);
  await profile.update({
    razor_pay_code: dto.razor_pay_code ?? profile.razor_pay_code,
    razor_pay_status: dto.razor_pay_status !== undefined ? Boolean(dto.razor_pay_status) : profile.razor_pay_status,
    razor_pay_by: actor.userId,
    razor_pay_datetime: now,
    updated_by: actor.userId,
    updated_on: now,
  });

  await user_razor_log.create({
    company_id: user.company_id,
    pk_user_id: user.id,
    user_razor_code: profile.razor_pay_code || "",
    log_by: actor.userId,
    log_datetime: now,
  });

  return { status: 200, message: "Razorpay configuration updated", data: profile };
};
