import bcrypt from "bcrypt";
import crypto from "crypto";
import { Op } from "sequelize";
import { sequelize } from "../../config/db.config.js";
import { companyModel, roleModel, user_otp, userModel } from "../../models/index.js";
import { contactKey, EMAIL_RE, findContactOwner, loggableProfile, saveProfile } from "../../controller/userController.js";
import { logAction } from "../../utils/auditLog.js";
import { provisionEmployee } from "../../utils/helper.js";
import { canSubscribe, isValidMobile, readProfile, roleTypeOf, USER_TYPES } from "../../utils/userType.js";
import { isNonEmpty } from "../../utils/validate.js";
import { isBadTokenError, isValidFcmToken, sendToPhone } from "../notificationService/fcmService.js";

/** Login name of the Manufacturer that gets every customer who signs up; its ids are read from the DB. */
const manufacturerUserName = () => process.env.SIGNUP_MANUFACTURER || "skylabs";

const OTP_TYPE = "SIGNUP";
const OTP_VALID_MINUTES = 10;
const OTP_RESEND_SECONDS = 30;
const MAX_WRONG_TRIES = 5;
/** user_otp.opt_status: 1 = used, 0 = waiting, -1, -2, ... = waiting after that many wrong tries. */
const OTP_USED = 1;
const OTP_WAITING = 0;

/** A problem the app shows to the user. */
export class SignupError extends Error {
    constructor(message, status = 400) {
        super(message);
        this.status = status;
    }
}

/** Random 4 digits, 1000 to 9999. */
const generateOtp = () => String(crypto.randomInt(1000, 10000));

/**
 * Sends the OTP as a push notification to the phone that is signing up (free, no SMS or email).
 * This does not prove that the mobile number belongs to the user; only an SMS or a call can.
 */
const deliverOtp = async ({ otp, fcmToken, expiresAt }) => {
    try {
        await sendToPhone(fcmToken, {
            title: "Signup OTP",
            body: `${otp} is your OTP. It is valid for ${OTP_VALID_MINUTES} minutes.`,
            data: { type: "SIGNUP_OTP", otp },
        }, expiresAt);
    } catch (err) {
        console.error("Signup OTP not sent:", err.code || err.message);
        if (isBadTokenError(err)) throw new SignupError("Invalid fcm_token");
        throw new SignupError("OTP could not be sent. Please try again", 503);
    }
};

/** The Manufacturer and the Customer role of its company. */
const getSignupTarget = async () => {
    const users = await userModel.findAll({
        where: { user_name: manufacturerUserName(), is_deleted: false, status: true },
        include: [
            { model: roleModel, as: "role", attributes: ["id", "name", "rolename", "user_category"] },
            { model: companyModel, as: "company", attributes: ["id", "name"], where: { is_deleted: false, status: true } },
        ],
    });
    const manufacturers = users.filter((u) => canSubscribe(u.role));
    // User names are unique only inside a company, so never guess between two
    if (manufacturers.length !== 1) {
        console.error(`Signup: ${manufacturers.length} active manufacturers with user name "${manufacturerUserName()}"`);
        throw new SignupError("Signup is not available right now", 503);
    }
    const [manufacturer] = manufacturers;
    const roles = await roleModel.findAll({
        where: { company_id: manufacturer.company_id, is_deleted: false, status: true }, order: [["id", "ASC"]],
    });
    const role = roles.find((r) => roleTypeOf(r) === USER_TYPES.CUSTOMER);
    if (!role) {
        console.error("Signup: the manufacturer's company has no active Customer role");
        throw new SignupError("Signup is not available right now", 503);
    }
    return { manufacturer, role };
};

const readContact = async (contact) => {
    if (!isValidMobile(contact)) throw new SignupError("Valid 10-digit mobile number is required");
    if (await findContactOwner(contact)) throw new SignupError("Contact number already exist");
    return contactKey(contact);
};

export const sendSignupOtp = async (body) => {
    if (!isValidFcmToken(body.fcm_token)) throw new SignupError("Valid fcm_token is required to send the OTP");
    const contact = await readContact(body.contact);
    const { manufacturer } = await getSignupTarget();

    const where = { otp_type: OTP_TYPE, otp_on: contact, opt_status: { [Op.ne]: OTP_USED } };
    const now = new Date();
    const recent = await user_otp.findOne({
        where: { ...where, created_on: { [Op.gt]: new Date(now - OTP_RESEND_SECONDS * 1000) } },
    });
    if (recent) throw new SignupError(`Please wait ${OTP_RESEND_SECONDS} seconds before asking for a new OTP`, 429);

    // Only the newest OTP of a number works
    await user_otp.destroy({ where });
    const otp = generateOtp();
    const row = await user_otp.create({
        otp_type: OTP_TYPE, otp_on: contact, otp, created_on: now, updated_on: now, opt_status: OTP_WAITING,
        // No user yet: the manufacturer stands in until the signup is complete
        user_id: manufacturer.id, company_id: manufacturer.company_id,
    });
    try {
        await deliverOtp({ otp, fcmToken: body.fcm_token, expiresAt: new Date(now.getTime() + OTP_VALID_MINUTES * 60 * 1000) });
    } catch (err) {
        // Not sent, so the user can ask again without waiting
        await user_otp.destroy({ where: { otp_id: row.otp_id } });
        throw err;
    }
    return { contact, expires_in: OTP_VALID_MINUTES * 60, resend_after: OTP_RESEND_SECONDS };
};

/** Returns the id of the matching OTP row. Every call counts as a try before the OTP is compared. */
const checkOtp = async (contact, otp) => {
    const row = await user_otp.findOne({
        where: {
            otp_type: OTP_TYPE, otp_on: contact, opt_status: { [Op.lte]: OTP_WAITING },
            created_on: { [Op.gt]: new Date(Date.now() - OTP_VALID_MINUTES * 60 * 1000) },
        },
        order: [["created_on", "DESC"]],
    });
    if (!row) throw new SignupError("OTP is expired. Please get a new OTP");

    const [counted] = await user_otp.update(
        { opt_status: sequelize.literal("opt_status - 1"), updated_on: new Date() },
        { where: { otp_id: row.otp_id, opt_status: { [Op.between]: [1 - MAX_WRONG_TRIES, OTP_WAITING] } } },
    );
    if (!counted) throw new SignupError("Too many wrong tries. Please get a new OTP", 429);
    if (row.otp !== String(otp).trim()) throw new SignupError("Invalid OTP");
    return row.otp_id;
};

/** Creates the customer in User Master, under the manufacturer. */
export const signupCustomer = async (body) => {
    const { firstName, lastName, email, password, otp, profile } = body;
    if (!isNonEmpty(firstName) || firstName.trim().length > 100) {
        throw new SignupError("First name is required (max 100 characters)");
    }
    if (lastName != null && (typeof lastName !== "string" || lastName.trim().length > 100)) {
        throw new SignupError("Last name must be at most 100 characters");
    }
    if (!isNonEmpty(email) || !EMAIL_RE.test(email.trim()) || email.trim().length > 150) {
        throw new SignupError("Valid email is required");
    }
    if (!isNonEmpty(password) || password.length < 6) {
        throw new SignupError("Password is required (min 6 characters)");
    }
    if (otp == null || String(otp).trim() === "") throw new SignupError("OTP is required");
    const contact = await readContact(body.contact);

    // Login name: the one the customer chose, else the mobile number
    const user_name = isNonEmpty(body.user_name) ? body.user_name.trim() : contact;
    if (user_name.length > 100) throw new SignupError("User name must be at most 100 characters");
    // In every company, because login looks a user up by user name alone
    if (await userModel.findOne({ where: { user_name, is_deleted: false }, attributes: ["id"] })) {
        throw new SignupError("User name already exist");
    }
    // Deleted users too: the DB keeps the email unique for them as well
    const emailLower = email.trim().toLowerCase();
    if (await userModel.findOne({ where: { email: emailLower }, attributes: ["id"] })) {
        throw new SignupError("Email already exist");
    }

    const { manufacturer, role } = await getSignupTarget();
    const { error, values } = await readProfile(USER_TYPES.CUSTOMER, profile);
    if (error) throw new SignupError(error);

    const otpId = await checkOtp(contact, otp);
    const passwordHash = await bcrypt.hash(password, 10);

    const { user, savedProfile } = await sequelize.transaction(async (transaction) => {
        // One OTP makes one user, even when the app sends the form twice
        const [used] = await user_otp.update(
            { opt_status: OTP_USED, updated_on: new Date() },
            { where: { otp_id: otpId, opt_status: { [Op.ne]: OTP_USED } }, transaction },
        );
        if (!used) throw new SignupError("OTP is already used");

        const user = await userModel.create({
            company_id: manufacturer.company_id,
            role_id: role.id,
            parentId: manufacturer.id,
            user_name,
            password: passwordHash,
            first_name: firstName.trim(),
            last_name: lastName?.trim() || null,
            email: emailLower,
            contact,
            status: true,
            is_subchild_create: false,
        }, { transaction });
        await user_otp.update({ user_id: user.id }, { where: { otp_id: otpId }, transaction });
        const savedProfile = await saveProfile({ user, values, actorId: user.id, transaction });
        return { user, savedProfile };
    });

    const data = user.toJSON();
    delete data.password;
    data.profile = loggableProfile(savedProfile.toJSON());
    await logAction({ userId: user.id, tableName: "user_master", actionType: "CREATE", recordId: user.id, newValues: data });

    // Same Vahan sync as User Master, but the customer does not wait for it
    provisionEmployee({
        centralUserId: user.id, roleId: role.central_role_id ?? 0, userName: user.user_name,
        firstName: user.first_name, lastName: user.last_name, email: user.email,
        contact: user.contact, CentralParentUserId: user.parentId,
    }).then((result) => { if (!result.ok) console.error("ProvisionEmployee failed:", result.error); });

    return data;
};
