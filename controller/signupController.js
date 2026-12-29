import { sendSignupOtp, signupCustomer, SignupError } from "../services/authService/signupService.js";
import ResponseService from "../utils/httpService.js";

const fail = (res, err) => {
    if (err instanceof SignupError) return ResponseService.error(res, err.message, null, err.status);
    console.error("Signup error:", err.message);
    return ResponseService.error(res, "Signup failed. Please try again");
};

export const signupSendOtp = async (req, res) => {
    try {
        return ResponseService.success(res, "OTP sent successfully", await sendSignupOtp(req.body ?? {}));
    } catch (err) {
        return fail(res, err);
    }
};

export const signup = async (req, res) => {
    try {
        return ResponseService.success(res, "Signup successfully", await signupCustomer(req.body ?? {}), 201);
    } catch (err) {
        return fail(res, err);
    }
};
