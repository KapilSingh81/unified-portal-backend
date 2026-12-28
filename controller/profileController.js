import bcrypt from "bcrypt";
import { Op } from "sequelize";
import { sequelize } from "../config/db.config.js";
import ResponseService from "../utils/httpService.js";
import { isNonEmpty } from "../utils/validate.js";
import { logAction } from "../utils/auditLog.js";
import { companyModel, roleModel, userModel, user_profile } from "../models/index.js";
import { isValidMobile, profileKeys, readProfile, roleTypeOf } from "../utils/userType.js";
import { contactKey, EMAIL_RE, findContactOwner, loggableProfile, saveProfile } from "./userController.js";

/** Company and identity details stay with the person who created the user (User Master). */
const LOCKED = ['org_name', 'gst_no', 'pan_no', 'aadhaar_no'];
const MAX_PASSWORD_BYTES = 72; // bcrypt ignores everything after this

const loadSelf = (id) => userModel.findOne({
    where: { id, is_deleted: false, status: true },
    include: [
        { model: roleModel, as: 'role', attributes: ['id', 'name', 'rolename'] },
        { model: companyModel, as: 'company', attributes: ['id', 'name'] },
    ],
});

/** The logged-in user's own details. The Aadhaar number is never sent in full. */
const Get = async (req, res) => {
    try {
        const user = await loadSelf(req.userId);
        if (!user) return ResponseService.notFound(res, 'User not found');
        const type = roleTypeOf(user.role);
        const row = await user_profile.findOne({ where: { user_id: user.id }, raw: true });
        const profile = Object.fromEntries(profileKeys(type).map((key) => [key, row?.[key] ?? null]));

        return ResponseService.success(res, 'Success', {
            user_name: user.user_name,
            first_name: user.first_name,
            last_name: user.last_name,
            email: user.email,
            contact: user.contact,
            role_name: user.role?.rolename || user.role?.name || '',
            role_type: type,
            company_name: user.company?.name ?? '',
            profile: loggableProfile(profile),
        });
    } catch (error) {
        return ResponseService.error(res, error.message);
    }
};

const Update = async (req, res) => {
    try {
        const user = await loadSelf(req.userId);
        if (!user) return ResponseService.notFound(res, 'User not found');
        const type = roleTypeOf(user.role);

        const { firstName, lastName, email, contact, profile } = req.body ?? {};
        for (const [value, label, max] of [[firstName, 'First name', 100], [lastName, 'Last name', 100], [email, 'Email', 150], [contact, 'Mobile number', 20]]) {
            if (value != null && typeof value !== 'string') return ResponseService.badRequest(res, `${label} is not valid`);
            if (value && value.trim().length > max) return ResponseService.badRequest(res, `${label} must be at most ${max} characters`);
        }
        if (!isNonEmpty(firstName)) return ResponseService.badRequest(res, 'First name is required');
        if (!isNonEmpty(email) || !EMAIL_RE.test(email.trim())) return ResponseService.badRequest(res, 'Valid email is required');

        const emailLower = email.trim().toLowerCase();
        if (await userModel.findOne({ where: { email: emailLower, is_deleted: false, id: { [Op.ne]: user.id } }, attributes: ['id'] })) {
            return ResponseService.badRequest(res, 'Email already exist');
        }
        // An old number that breaks today's rules does not block saving the other details
        if (contactKey(contact) !== contactKey(user.contact)) {
            if ((type || isNonEmpty(contact)) && !isValidMobile(contact)) {
                return ResponseService.badRequest(res, 'Valid 10-digit mobile number is required');
            }
            if (await findContactOwner(contact, user.id)) return ResponseService.badRequest(res, 'Contact number already exist');
        }

        const { error, values } = await readProfile(type, profile, profileKeys(type).filter((key) => !LOCKED.includes(key)));
        if (error) return ResponseService.badRequest(res, error);

        const pick = () => ({ first_name: user.first_name, last_name: user.last_name, email: user.email, contact: user.contact });
        const oldValues = pick();
        const saved = await sequelize.transaction(async (transaction) => {
            await user.update({
                first_name: firstName.trim(),
                last_name: lastName?.trim() || null,
                email: emailLower,
                contact: contact?.trim() || null,
            }, { transaction });
            return values ? saveProfile({ user, values, actorId: user.id, transaction }) : null;
        });

        await logAction({
            userId: user.id, tableName: 'user_master', actionType: 'UPDATE', recordId: user.id, oldValues,
            newValues: { ...pick(), ...(saved ? { profile: loggableProfile(saved.toJSON()) } : {}) },
        });
        return ResponseService.success(res, 'Profile updated successfully', pick());
    } catch (error) {
        return ResponseService.error(res, error.message);
    }
};

const ChangePassword = async (req, res) => {
    try {
        const { current_password, new_password } = req.body ?? {};
        if (!isNonEmpty(current_password)) return ResponseService.badRequest(res, 'Current password is required');
        if (!isNonEmpty(new_password) || new_password.length < 6) {
            return ResponseService.badRequest(res, 'New password must be at least 6 characters');
        }
        if (Buffer.byteLength(new_password) > MAX_PASSWORD_BYTES) return ResponseService.badRequest(res, 'New password is too long');

        const user = await loadSelf(req.userId);
        if (!user) return ResponseService.notFound(res, 'User not found');
        // 400, not 401: the app signs the user out on 401
        if (!(await bcrypt.compare(current_password, user.password))) {
            return ResponseService.badRequest(res, 'Current password is not correct');
        }
        if (current_password === new_password) {
            return ResponseService.badRequest(res, 'New password must be different from the current password');
        }

        await user.update({ password: await bcrypt.hash(new_password, 10) });
        await logAction({ userId: user.id, tableName: 'user_master', actionType: 'UPDATE', recordId: user.id, newValues: { password: 'changed by the user' } });
        return ResponseService.success(res, 'Password changed successfully');
    } catch (error) {
        return ResponseService.error(res, error.message);
    }
};

export { ChangePassword, Get, Update };
