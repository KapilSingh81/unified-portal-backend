import jwt from "jsonwebtoken";
import bcrypt from "bcrypt";
import crypto from "crypto";
import { Op } from "sequelize";
import { companyModel } from "../models/companyModel.js";
import { roleModel } from "../models/roleModel.js";
import { userModel } from "../models/userModel.js";
import { revokedTokenModel } from "../models/revokedTokenModel.js";
import ResponseService from "../utils/httpService.js";
import { isUuid } from "../utils/validate.js";
import { canCreateUsers } from "../utils/userType.js";
import { closeSession, DEVICE_LIMIT_MESSAGE, deviceLimitError, openSession } from "../services/authService/sessionService.js";
import { isValidFcmToken, registerFcmToken, removeSessionFcmToken } from "../services/notificationService/fcmService.js";

export const hashToken = (token) => crypto.createHash('sha256').update(token).digest('hex');

/** Where the user logs in from. Each login has its own token, so logout on one does not touch the other. */
const LOGIN_TYPES = ['web', 'mobile'];

export const login = async (req, res) => {
    try {
        const { username, password, type, device_id, device_name, logout_device_id } = req.body;
        if (!username || !password) {
            return ResponseService.badRequest(res, 'Username and password are required');
        }
        // Optional, so an app version that does not send it yet can still log in
        if (type != null && !LOGIN_TYPES.includes(type)) {
            return ResponseService.badRequest(res, 'type must be web or mobile');
        }
        // Notifications and the device limit are only for the mobile app: a web login ignores fcm_token.
        // Empty when the user has not allowed notifications on the phone
        const fcm_token = type === 'web' ? null : req.body.fcm_token;
        if (fcm_token && !isValidFcmToken(fcm_token)) {
            return ResponseService.badRequest(res, 'Invalid fcm_token');
        }
        if (logout_device_id && !isUuid(logout_device_id)) {
            return ResponseService.badRequest(res, 'Invalid logout_device_id');
        }

        const isUser = await userModel.findOne({
            where: { user_name: username.trim(), is_deleted: false },
            include: [
                { model: roleModel, as: "role", attributes: ["id", "name", "rolename"] },
                { model: companyModel, as: "company", attributes: ["id", "name"] },
            ],
        });
        if (!isUser) return ResponseService.badRequest(res, 'Invalid username or password');

        const isMatch = await bcrypt.compare(password, isUser.password);
        if (!isMatch) return ResponseService.badRequest(res, 'Invalid username or password');

        const token = jwt.sign(
            { id: isUser.id, company_id: isUser.company_id, role_id: isUser.role_id, ...(type && { type }) },
            process.env.JWT_SECRET,
            {
                algorithm: "HS256",
                issuer: "Skylabs",
                audience: "SkylabsGPS",
                subject: String(isUser.id),
                expiresIn: "1d",
                // Without this, two logins in the same second get the same token and log out together
                jwtid: crypto.randomUUID(),
            },
        );

        const expiresAt = new Date(jwt.decode(token).exp * 1000);
        if (type === 'mobile' || fcm_token) {
            const devices = await openSession({
                userId: isUser.id, jwtToken: token, expiresAt, fcmToken: fcm_token,
                deviceId: device_id, deviceName: device_name, logoutDeviceId: logout_device_id,
            });
            if (devices) return ResponseService.error(res, DEVICE_LIMIT_MESSAGE, deviceLimitError(devices), 409);
        }

        // A notification problem must not stop the login; the app can retry on /api/notification/fcm-token
        let fcmRegistered = false;
        if (fcm_token) {
            try {
                await registerFcmToken({
                    userId: isUser.id, fcmToken: fcm_token, jwtToken: token, expiresAt,
                });
                fcmRegistered = true;
            } catch (err) {
                console.error('FCM token not saved:', err.message);
            }
        }

        const user = isUser.toJSON();
        delete user.password;
        delete user.role_id;
        delete user.company_id;
        return ResponseService.success(res, 'Login successfully', { user, token, is_subchild_create: canCreateUsers(isUser), ...(fcm_token && { fcm_registered: fcmRegistered }) });
    } catch (err) {
        console.error(err.message);
        return ResponseService.error(res, err.message);
    }
};

/** Revokes only the token of this request: the same user stays logged in on their other devices. */
export const logout = async (req, res) => {
    try {
        const token = req.headers.authorization?.split(' ')[1];
        if (!token) return ResponseService.badRequest(res, 'Token is required');
        await removeSessionFcmToken(token);
        await closeSession(token);
        const decoded = jwt.decode(token);
        const expiresAt = decoded?.exp ? new Date(decoded.exp * 1000) : new Date(Date.now() + 24 * 60 * 60 * 1000);
        await revokedTokenModel.findOrCreate({
            where: { token_hash: hashToken(token) },
            defaults: { user_id: req.userId, expires_at: expiresAt },
        });

        await revokedTokenModel.destroy({ where: { expires_at: { [Op.lt]: new Date() } } });

        return ResponseService.success(res, 'Logout successfully');
    } catch (err) {
        console.error(err.message);
        return ResponseService.error(res, err.message);
    }
};