import bcrypt from "bcrypt";
import { Op, QueryTypes, fn, col, literal, where as sqlWhere } from "sequelize";
import { sequelize } from "../config/db.config.js";
import ResponseService from "../utils/httpService.js";
import { isUuid, isNonEmpty } from "../utils/validate.js";
import { logAction } from "../utils/auditLog.js";
import {
    companyModel, roleModel, parentUserMappingModel,
    userModel, user_profile,
} from "../models/index.js";
import { userPermissionMappingModel } from "../models/userPermissionModel.js";
import { getActor, getSubtreeIds, provisionEmployee } from "../utils/helper.js";
import { containsPattern, findPage, readPaging } from "../utils/listPaging.js";
import { saveUploadedAsset } from "../utils/portalHelpers.js";
import {
    allowedTypesFor, canAssignRole, canCreateUsers, canGiveModules, canHaveSubUsers, canSubscribe, isValidMobile, readProfile, roleCategoryOf, roleTypeOf, USER_TYPES,
} from "../utils/userType.js";

const SAFE_ATTRS = { exclude: ['password'] };
const INCLUDE = [
    { model: roleModel, as: 'role', attributes: ['id', 'name', 'rolename', 'user_category'] },
    { model: companyModel, as: 'company', attributes: ['id', 'name'] },
];
export const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
const LOGO_FOLDER = 'company-logos';

// Last 10 digits, so "+91 98765-43210" and "9876543210" count as the same number.
export const contactKey = (v) => String(v ?? '').replace(/\D/g, '').slice(-10);

/** Another active user (any company, same as email) already holding this contact number. */
export const findContactOwner = (contact, excludeId = null) => {
    const key = contactKey(contact);
    if (!key) return null;
    const stored = [' ', '-', '+', '(', ')'].reduce((expr, ch) => fn('REPLACE', expr, ch, ''), col('contact'));
    const conditions = [{ is_deleted: false }, sqlWhere(fn('RIGHT', stored, 10), key)];
    if (excludeId) conditions.push({ id: { [Op.ne]: excludeId } });
    return userModel.findOne({ where: { [Op.and]: conditions }, attributes: ['id'] });
};

/** Profile as written to the audit log: the Aadhaar number is never copied there in full. */
export const loggableProfile = ({ aadhaar_no, ...profile }) =>
    ({ ...profile, ...(aadhaar_no ? { aadhaar_no: `XXXXXXXX${aadhaar_no.slice(-4)}` } : {}) });

/** Creates or updates the 1:1 user_profile row. */
export const saveProfile = async ({ user, values, logo, actorId, transaction }) => {
    const row = { ...values, company_id: user.company_id, updated_by: actorId, updated_on: new Date() };
    if (logo) {
        row.profile_image_path = `${LOGO_FOLDER}/${saveUploadedAsset(logo.buffer, LOGO_FOLDER, 'logo', logo.ext)}`;
    }
    const existing = await user_profile.findOne({ where: { user_id: user.id }, transaction });
    if (existing) return existing.update(row, { transaction });
    return user_profile.create({ ...row, user_id: user.id }, { transaction });
};

/** Roles the logged-in user can give to a new user, with the user type that decides the form fields. */
const AssignableRoles = async (req, res) => {
    try {
        const actor = await getActor(req.userId);
        if (!actor) return ResponseService.notFound(res, 'User not found');

        const company_id = actor.isAdmin ? req.query.company_id : actor.user.company_id;
        if (!isUuid(company_id)) return ResponseService.badRequest(res, 'Valid company id is required');

        const rows = await roleModel.findAll({
            where: { company_id, is_deleted: false, status: true },
            attributes: ['id', 'name', 'rolename', 'user_category'],
            order: [['name', 'ASC']],
        });
        const roles = rows
            .filter((role) => canAssignRole(actor, role))
            .map((role) => ({ ...role.toJSON(), type: roleTypeOf(role), user_category: roleCategoryOf(role) }));
        const found = new Set(roles.map((r) => r.type));
        const missing = (allowedTypesFor(actor) ?? []).filter((type) => !found.has(type));
        return ResponseService.success(res, 'Success', { roles, missing });
    } catch (error) {
        return ResponseService.error(res, error.message);
    }
};

const canManage = async (actor, targetId) => {
    if (actor.isAdmin) return true;
    const ids = await getSubtreeIds(actor.user.id);
    return ids.includes(targetId);
};

const Create = async (req, res) => {
    try {
        const actor = await getActor(req.userId);
        if (!actor) return ResponseService.notFound(res, 'Creator not found');
        if (!actor.isAdmin && !canCreateUsers(actor.user)) {
            return ResponseService.error(res, 'You are not allowed to create users', 403);
        }

        const {
            company_id, role_id, user_name, password, status,
            firstName, lastName, email, contact, is_subchild_create, profile,
        } = req.body;

        if (!isUuid(company_id)) return ResponseService.badRequest(res, 'Valid company id is required');
        if (!isUuid(role_id)) return ResponseService.badRequest(res, 'Valid role id is required');
        if (!isNonEmpty(user_name)) return ResponseService.badRequest(res, 'User name is required');
        if (!isNonEmpty(password) || password.length < 6) {
            return ResponseService.badRequest(res, 'Password is required (min 6 characters)');
        }
        if (!isNonEmpty(firstName)) return ResponseService.badRequest(res, 'First name is required');
        if (!isNonEmpty(email) || !EMAIL_RE.test(email.trim())) {
            return ResponseService.badRequest(res, 'Valid email is required');
        }

        // Non-admin can only create inside own company
        if (!actor.isAdmin && company_id !== actor.user.company_id) {
            return ResponseService.error(res, 'You can only create users in your own company', 403);
        }

        const company = await companyModel.findOne({ where: { id: company_id, is_deleted: false } });
        if (!company) return ResponseService.notFound(res, 'Company not found');

        const role = await roleModel.findOne({ where: { id: role_id, company_id, is_deleted: false } });
        if (!role) return ResponseService.notFound(res, 'Role not found for this company');

        // Admin -> Manufacturer; Manufacturer -> any role of the company except Manufacturer and Admin;
        // Dealer, Reseller -> Customer, or the same as a Manufacturer when is_subchild_create is on
        if (!canAssignRole(actor, role)) {
            return ResponseService.forbidden(res, 'You are not allowed to create a user with this role');
        }
        const type = roleTypeOf(role);
        if (type && !isValidMobile(contact)) {
            return ResponseService.badRequest(res, 'Valid 10-digit mobile number is required');
        }
        const { error: profileError, values: profileValues, logo } = await readProfile(type, profile);
        if (profileError) return ResponseService.badRequest(res, profileError);

        const exists = await userModel.findOne({ where: { company_id, user_name: user_name.trim(), is_deleted: false } });
        if (exists) return ResponseService.badRequest(res, 'User name already exist');

        const emailLower = email.trim().toLowerCase();
        const emailExists = await userModel.findOne({ where: { email: emailLower, is_deleted: false } });
        if (emailExists) return ResponseService.badRequest(res, 'Email already exist');

        if (await findContactOwner(contact)) {
            return ResponseService.badRequest(res, 'Contact number already exist');
        }

        const { user, savedProfile } = await sequelize.transaction(async (transaction) => {
            const user = await userModel.create({
                company_id,
                role_id,
                user_name: user_name.trim(),
                password: await bcrypt.hash(password, 10),
                status: status ?? true,
                first_name: firstName.trim(),
                last_name: lastName?.trim() || null,
                email: emailLower,
                contact: contact?.trim() || null,
                parentId: actor.user.id,
                // A manufacturer creates its own staff, dealers and customers, so the flag is on unless switched off
                is_subchild_create: canHaveSubUsers(type) && !!(is_subchild_create ?? type === USER_TYPES.MANUFACTURER),
            }, { transaction });
            const savedProfile = profileValues
                ? await saveProfile({ user, values: profileValues, logo, actorId: actor.user.id, transaction })
                : null;
            return { user, savedProfile };
        });

        const data = user.toJSON();
        delete data.password;
        if (savedProfile) data.profile = loggableProfile(savedProfile.toJSON());
        await logAction({ userId: req.userId, tableName: 'user_master', actionType: 'CREATE', recordId: user.id, newValues: data });

        const provision = await provisionEmployee({
            centralUserId: user.id,
            roleId: role.central_role_id ?? 0,
            userName: user.user_name,
            firstName: user.first_name,
            lastName: user.last_name,
            email: user.email,
            contact: user.contact,
            CentralParentUserId : user.parentId
        });
        if (!provision.ok) {
            console.error('ProvisionEmployee failed:', provision.error);
        }
        return ResponseService.created(res, data, 'User created successfully');
    } catch (error) {
        return ResponseService.error(res, error.message);
    }
};


const lc = (v) => String(v).toLowerCase();

const List = async (req, res) => {
    try {
        const actor = await getActor(req.userId);
        if (!actor) return ResponseService.notFound(res, 'User not found');

        const { company_id, role_id, parent_id, deep } = req.query;
        const where = { is_deleted: false };
        if (company_id) {
            if (!isUuid(company_id)) return ResponseService.badRequest(res, 'Invalid company id');
            where.company_id = company_id;
        }
        if (role_id) {
            if (!isUuid(role_id)) return ResponseService.badRequest(res, 'Invalid role id');
            where.role_id = role_id;
        }
        let allowedIds = actor.isAdmin ? null : await getSubtreeIds(actor.user.id);

        if (parent_id) {
            if (!isUuid(parent_id)) return ResponseService.badRequest(res, 'Invalid parent id');
            if (deep === 'true') {
                let ids = await getSubtreeIds(parent_id);
                if (allowedIds) {
                    const allowed = new Set(allowedIds.map(lc));
                    ids = ids.filter((i) => allowed.has(lc(i)));
                }
                allowedIds = ids;
            } else {
                where.parentId = parent_id;
            }
        }
        if (allowedIds) where.id = { [Op.in]: allowedIds };

        // A manufacturer or dealer / reseller also sees itself. A manufacturer: only the users it created, not those of its resellers
        const withSelf = !actor.isAdmin && !parent_id && canGiveModules(actor.user.role);
        if (withSelf) {
            delete where.id;
            where[Op.or] = [
                { id: actor.user.id },
                canSubscribe(actor.user.role) ? { parentId: actor.user.id } : { id: { [Op.in]: allowedIds } },
            ];
        }

        const paging = readPaging(req.query);
        const searchIn = ['user_name', '$company.name$', '$role.name$', '$role.rolename$'];
        if (paging?.searchText) {
            const like = { [Op.like]: containsPattern(paging.searchText) };
            const matchingParents = await userModel.findAll({
                where: sqlWhere(fn('CONCAT', col('first_name'), ' ', col('last_name')), like), attributes: ['id'], raw: true,
            });
            searchIn.push(
                sqlWhere(fn('CONCAT', col('user_master.first_name'), ' ', col('user_master.last_name')), like),
                { parentId: { [Op.in]: matchingParents.map((p) => p.id) } },
            );
        }
        const result = await findPage(userModel, {
            where,
            attributes: SAFE_ATTRS,
            include: INCLUDE,
            order: [
                // Own row on top
                ...(withSelf ? [[literal(`CASE WHEN [user_master].[id] = ${sequelize.escape(actor.user.id)} THEN 0 ELSE 1 END`), 'ASC']] : []),
                ['first_name', 'ASC'], ['user_name', 'ASC'], ['id', 'ASC'],
            ],
        }, paging, searchIn);
        const users = paging ? result.data : result;
        const parentIds = [...new Set(users.map((u) => u.parentId).filter(Boolean))];
        const parents = parentIds.length
            ? await userModel.findAll({
                where: { id: { [Op.in]: parentIds } },
                attributes: ['id', 'first_name', 'last_name'],
            })
            : [];
        const parentMap = new Map(parents.map((p) => [lc(p.id), p]));

        // direct sub-user counts
        const userIds = users.map((u) => u.id);
        const counts = userIds.length
            ? await userModel.findAll({
                where: { parentId: { [Op.in]: userIds }, is_deleted: false },
                attributes: ['parentId', [fn('COUNT', col('id')), 'cnt']],
                group: ['parentId'],
                raw: true,
            })
            : [];
        const countMap = new Map(counts.map((c) => [lc(c.parentId), Number(c.cnt)]));

        const data = users.map((u) => {
            const row = u.toJSON();
            const p = u.parentId ? parentMap.get(lc(u.parentId)) : null;
            row.parentName = p ? [p.first_name, p.last_name].filter(Boolean).join(' ') : null;
            row.childCount = countMap.get(lc(u.id)) || 0;
            row.is_self = !actor.isAdmin && u.id === actor.user.id; // no edit or delete on the own row
            return row;
        });

        return ResponseService.success(res, 'Success', paging ? { ...result, data } : data);
    } catch (error) {
        return ResponseService.error(res, error.message);
    }
};

const GetById = async (req, res) => {
    try {
        const { id } = req.params;
        if (!isUuid(id)) return ResponseService.badRequest(res, 'Valid user id is required');

        const actor = await getActor(req.userId);
        if (!actor) return ResponseService.notFound(res, 'User not found');
        if (id !== actor.user.id && !(await canManage(actor, id))) {
            return ResponseService.error(res, 'Access denied', 403);
        }
        const user = await userModel.findOne({ where: { id, is_deleted: false }, attributes: SAFE_ATTRS, include: INCLUDE });
        if (!user) return ResponseService.notFound(res, 'User not found');
        const profile = await user_profile.findOne({ where: { user_id: id }, raw: true });
        return ResponseService.success(res, 'Success', { ...user.toJSON(), role_type: roleTypeOf(user.role), profile });
    } catch (error) {
        return ResponseService.error(res, error.message);
    }
};

const update = async (req, res) => {
    try {
        const { id } = req.params;
        if (!isUuid(id)) return ResponseService.badRequest(res, 'Valid user id is required');

        const actor = await getActor(req.userId);
        if (!actor) return ResponseService.notFound(res, 'User not found');
        if (!(await canManage(actor, id))) {
            return ResponseService.error(res, 'Access denied', 403);
        }

        const user = await userModel.findOne({ where: { id, is_deleted: false } });
        if (!user) return ResponseService.notFound(res, 'User not found');

        const {
            user_name, role_id, password, status, firstName, lastName,
            email, contact, is_subchild_create, profile,
        } = req.body;
        const changes = {};
        let roleChanged = false;

        if (user_name !== undefined) {
            if (!isNonEmpty(user_name)) return ResponseService.badRequest(res, 'User name cannot be empty');
            const duplicate = await userModel.findOne({
                where: { company_id: user.company_id, user_name: user_name.trim(), is_deleted: false, id: { [Op.ne]: id } },
            });
            if (duplicate) return ResponseService.badRequest(res, 'User name already exist');
            changes.user_name = user_name.trim();
        }
        if (role_id !== undefined) {
            if (!isUuid(role_id)) return ResponseService.badRequest(res, 'Invalid role id');
            if (lc(role_id) !== lc(user.role_id)) {
                const role = await roleModel.findOne({ where: { id: role_id, company_id: user.company_id, is_deleted: false } });
                if (!role) return ResponseService.notFound(res, 'Role not found for this company');
                if (!canAssignRole(actor, role)) {
                    return ResponseService.forbidden(res, 'You are not allowed to assign this role');
                }
                changes.role_id = role_id;
                roleChanged = true;
            }
        }
        const type = roleTypeOf(await roleModel.findByPk(changes.role_id ?? user.role_id));
        if (password !== undefined) {
            if (!isNonEmpty(password) || password.length < 6) {
                return ResponseService.badRequest(res, 'Password must be at least 6 characters');
            }
            changes.password = await bcrypt.hash(password, 10);
        }
        if (status !== undefined) changes.status = status;

        if (firstName !== undefined) {
            if (!isNonEmpty(firstName)) return ResponseService.badRequest(res, 'First name cannot be empty');
            changes.first_name = firstName.trim();
        }
        if (lastName !== undefined) changes.last_name = lastName?.trim() || null;
        if (email !== undefined) {
            if (!isNonEmpty(email) || !EMAIL_RE.test(email.trim())) {
                return ResponseService.badRequest(res, 'Valid email is required');
            }
            const emailLower = email.trim().toLowerCase();
            const emailExists = await userModel.findOne({
                where: { email: emailLower, is_deleted: false, id: { [Op.ne]: id } },
            });
            if (emailExists) return ResponseService.badRequest(res, 'Email already exist');
            changes.email = emailLower;
        }
        if (contact !== undefined) {
            // Only when the number changes, so users with an old duplicate number can still be edited
            if (contactKey(contact) !== contactKey(user.contact) && (await findContactOwner(contact, id))) {
                return ResponseService.badRequest(res, 'Contact number already exist');
            }
            if (type && contactKey(contact) !== contactKey(user.contact) && !isValidMobile(contact)) {
                return ResponseService.badRequest(res, 'Valid 10-digit mobile number is required');
            }
            changes.contact = contact?.trim() || null;
        }

        // Admin, or the direct parent (who must hold the permission), can change the flag
        if (is_subchild_create !== undefined) {
            // parentId is a uniqueidentifier (upper case), id is char(36)
            const isParent = lc(user.parentId) === lc(actor.user.id);
            if (!actor.isAdmin && !isParent) {
                return ResponseService.error(res, 'Only admin or the parent user can change this permission', 403);
            }
            if (!actor.isAdmin && !actor.user.is_subchild_create) {
                return ResponseService.error(res, 'You do not have this permission yourself', 403);
            }
            changes.is_subchild_create = !!is_subchild_create;
        }
        if (!canHaveSubUsers(type)) changes.is_subchild_create = false;

        // Old clients that send no profile keep working; a new role needs its own profile details
        let profileInput = { values: null, logo: null };
        if (profile !== undefined || roleChanged) {
            profileInput = await readProfile(type, profile);
            if (profileInput.error) return ResponseService.badRequest(res, profileInput.error);
        }

        const oldValues = user.toJSON();
        delete oldValues.password;
        let savedProfile = null;

        await sequelize.transaction(async (transaction) => {
            await user.update(changes, { transaction });
            if (profileInput.values) {
                savedProfile = await saveProfile({ user, ...profileInput, actorId: actor.user.id, transaction });
            }
            if (roleChanged) {
                await userPermissionMappingModel.destroy({ where: { user_id: id }, transaction });
            }
        });

        const data = user.toJSON();
        delete data.password;
        if (savedProfile) data.profile = loggableProfile(savedProfile.toJSON());
        await logAction({ userId: req.userId, tableName: 'user_master', actionType: 'UPDATE', recordId: id, oldValues, newValues: data });
        return ResponseService.success(res, 'User updated successfully', data);
    } catch (error) {
        return ResponseService.error(res, error.message);
    }
};

const deleteUser = async (req, res) => {
    try {
        const { id } = req.params;
        if (!isUuid(id)) return ResponseService.badRequest(res, 'Valid user id is required');

        const actor = await getActor(req.userId);
        if (!actor) return ResponseService.notFound(res, 'User not found');
        if (id === actor.user.id) {
            return ResponseService.error(res, 'You cannot delete yourself', 400);
        }
        if (!(await canManage(actor, id))) {
            return ResponseService.error(res, 'Access denied', 403);
        }

        const user = await userModel.findOne({ where: { id, is_deleted: false } });
        if (!user) return ResponseService.notFound(res, 'User not found');

        const oldValues = user.toJSON();
        delete oldValues.password;

        await sequelize.transaction(async (transaction) => {
            // Re-parent direct children to the deleted user's parent so the tree stays connected
            await userModel.update(
                { parentId: user.parentId },
                { where: { parentId: id, is_deleted: false }, transaction }
            );
            await parentUserMappingModel.destroy({
                where: { [Op.or]: [{ parent_user_id: id }, { child_user_id: id }] },
                transaction,
            });
            await userPermissionMappingModel.destroy({ where: { user_id: id }, transaction });
            await user.update({ is_deleted: true }, { transaction });
        });
        await logAction({ userId: req.userId, tableName: 'user_master', actionType: 'DELETE', recordId: id, oldValues });
        return ResponseService.success(res, 'User deleted successfully');
    } catch (error) {
        return ResponseService.error(res, error.message);
    }
};

export { AssignableRoles, Create, List, GetById, update, deleteUser };