import ResponseService from "../utils/httpService.js";
import { DEVICE_LIMIT_MESSAGE, deviceLimitError, openSession } from "../services/authService/sessionService.js";
import { isValidFcmToken, registerFcmToken, sendToUsers } from "../services/notificationService/fcmService.js";

export const SaveFcmToken = async (req, res) => {
    try {
        if (req.loginType === "web") return ResponseService.badRequest(res, "Notifications are only for the mobile app");
        const { fcm_token } = req.body ?? {};
        if (!isValidFcmToken(fcm_token)) return ResponseService.badRequest(res, "Valid fcm_token is required");
        const login = { userId: req.userId, fcmToken: fcm_token, jwtToken: req.token, expiresAt: req.tokenExpiresAt };
        // Does nothing for a counted login; one made without type "mobile" must take a place first
        const devices = await openSession(login);
        if (devices) return ResponseService.error(res, DEVICE_LIMIT_MESSAGE, deviceLimitError(devices), 409);
        await registerFcmToken(login);
        return ResponseService.success(res, "Notification token saved");
    } catch (err) {
        console.error(err.message);
        return ResponseService.error(res, err.message);
    }
};

/** Sends only to the logged-in user's own phones. */
export const SendTest = async (req, res) => {
    try {
        const result = await sendToUsers(req.userId, {
            title: "Test notification",
            body: "Notifications are working on this phone",
            data: { type: "test" },
        });
        return ResponseService.success(
            res,
            result.sent ? "Test notification sent" : result.failed ? "Notification could not be sent" : "No phone is registered for this user",
            result
        );
    } catch (err) {
        console.error(err.message);
        return ResponseService.error(res, err.message);
    }
};
