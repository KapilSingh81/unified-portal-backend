import { Op } from "sequelize";
import ResponseService from "../utils/httpService.js";
import { pageRows, readPaging } from "../utils/listPaging.js";
import { isUuid, isNonEmpty } from "../utils/validate.js";
import { logAction } from "../utils/auditLog.js";
import { companyModel, roleModel, userModel } from "../models/index.js";
import { getActor } from "../utils/helper.js";
import { canManageRole, seesAllRoles, USER_CATEGORIES } from "../utils/userType.js";

const NOT_ALLOWED = 'Only an admin can add, change or delete roles';

const BAD_CATEGORY = 'User Type must be INTERNAL or EXTERNAL';

const Create = async (req, res) => {
    try {
        const { company_id, name, rolename, status, user_category } = req.body;
        if (!isUuid(company_id)) return ResponseService.badRequest(res, 'Valid company id is required');
        if (!isNonEmpty(name)) return ResponseService.badRequest(res, 'Role is required');
        if (!isNonEmpty(rolename)) return ResponseService.badRequest(res, 'Role Type is required');
        if (rolename.trim().length > 100) return ResponseService.badRequest(res, 'Role Type must be at most 100 characters');
        if (user_category && !USER_CATEGORIES.includes(user_category)) return ResponseService.badRequest(res, BAD_CATEGORY);

        const actor = await getActor(req.userId);
        if (!actor) return ResponseService.notFound(res, 'User not found');
        if (!seesAllRoles(actor)) return ResponseService.forbidden(res, NOT_ALLOWED);

        const company = await companyModel.findOne({ where: { id: company_id, is_deleted: false } });
        if (!company) return ResponseService.notFound(res, 'Company not found');

        // Role name is "User" for everyone; the role type is what must be unique in a company
        const exists = await roleModel.findOne({ where: { company_id, rolename: rolename.trim(), is_deleted: false } });
        if (exists) return ResponseService.badRequest(res, 'Role Type already exist');

        const role = await roleModel.create({
            company_id, name: name.trim(), rolename: rolename.trim(), user_category: user_category || null, status: status ?? true,
        });
        await logAction({ userId: req.userId, tableName: 'role_master', actionType: 'CREATE', recordId: role.id, newValues: role.toJSON() });
        return ResponseService.created(res, role, 'Role created successfully');
    } catch (error) {
        return ResponseService.error(res, error.message);
    }
};

const List = async (req, res) => {
    try {
        const actor = await getActor(req.userId);
        if (!actor) return ResponseService.notFound(res, 'User not found');

        const { company_id } = req.query;
        const where = { is_deleted: false };
        if (company_id) {
            if (!isUuid(company_id)) return ResponseService.badRequest(res, 'Invalid company id');
            where.company_id = company_id;
        }
        if (!seesAllRoles(actor)) where.company_id = actor.user.company_id;
        const roles = await roleModel.findAll({
            where,
            include: [{ model: companyModel, as: 'company', attributes: ['id', 'name'] }],
            order: [['name', 'ASC']],
        });
        const visible = roles.filter((role) => canManageRole(actor, role));
        return ResponseService.success(res, 'Success',
            pageRows(visible, readPaging(req.query), (role) => [role.name, role.rolename, role.company?.name]));
    } catch (error) {
        return ResponseService.error(res, error.message);
    }
};

const update = async (req, res) => {
    try {
        const { id } = req.params;
        if (!isUuid(id)) return ResponseService.badRequest(res, 'Valid role id is required');

        const role = await roleModel.findOne({ where: { id, is_deleted: false } });
        if (!role) return ResponseService.notFound(res, 'Role not found');

        const { name, rolename, status, user_category } = req.body;
        const company_id = req.body.company_id ?? role.company_id; // not sent = unchanged
        if (!isUuid(company_id)) return ResponseService.badRequest(res, 'Valid company id is required');
        if (!isNonEmpty(name)) return ResponseService.badRequest(res, 'Role is required');
        if (!isNonEmpty(rolename)) return ResponseService.badRequest(res, 'Role Type is required');
        if (rolename.trim().length > 100) return ResponseService.badRequest(res, 'Role Type must be at most 100 characters');
        if (user_category && !USER_CATEGORIES.includes(user_category)) return ResponseService.badRequest(res, BAD_CATEGORY);

        const actor = await getActor(req.userId);
        if (!actor) return ResponseService.notFound(res, 'User not found');
        if (!seesAllRoles(actor)) return ResponseService.forbidden(res, NOT_ALLOWED);

        if (company_id.toLowerCase() !== role.company_id.toLowerCase()) {
            const company = await companyModel.findOne({ where: { id: company_id, is_deleted: false } });
            if (!company) return ResponseService.notFound(res, 'Company not found');
            // A user and its role must be in the same company
            const userCount = await userModel.count({ where: { role_id: id, is_deleted: false } });
            if (userCount > 0) return ResponseService.conflict(res, 'Company cannot be changed: this role is assigned to users');
        }

        const duplicate = await roleModel.findOne({
            where: { company_id, rolename: rolename.trim(), is_deleted: false, id: { [Op.ne]: id } },
        });
        if (duplicate) return ResponseService.badRequest(res, 'Role Type already exist');

        const oldValues = role.toJSON();
        // The name is what makes a role an admin role, and the form always sends "User"
        const isAdminRole = seesAllRoles({ isAdmin: false, user: { role } });
        await role.update({
            company_id,
            name: isAdminRole ? role.name : name.trim(),
            rolename: rolename.trim(),
            // Not sent = unchanged; null or empty = cleared
            user_category: user_category === undefined ? role.user_category : (user_category || null),
            status: status ?? role.status,
        });
        await logAction({ userId: req.userId, tableName: 'role_master', actionType: 'UPDATE', recordId: id, oldValues, newValues: role.toJSON() });
        return ResponseService.success(res, 'Role updated successfully', role);
    } catch (error) {
        return ResponseService.error(res, error.message);
    }
};

const deleteRole = async (req, res) => {
    try {
        const { id } = req.params;
        if (!isUuid(id)) return ResponseService.badRequest(res, 'Valid role id is required');

        const role = await roleModel.findOne({ where: { id, is_deleted: false } });
        if (!role) return ResponseService.notFound(res, 'Role not found');

        const actor = await getActor(req.userId);
        if (!actor) return ResponseService.notFound(res, 'User not found');
        if (!seesAllRoles(actor)) return ResponseService.forbidden(res, NOT_ALLOWED);

        const userCount = await userModel.count({ where: { role_id: id, is_deleted: false } });
        if (userCount > 0) return ResponseService.conflict(res, 'Role is assigned to users, reassign them first');

        const oldValues = role.toJSON();
        await role.update({ is_deleted: true });
        await logAction({ userId: req.userId, tableName: 'role_master', actionType: 'DELETE', recordId: id, oldValues });
        return ResponseService.success(res, 'Role deleted successfully');
    } catch (error) {
        return ResponseService.error(res, error.message);
    }
};

export { Create, List, update, deleteRole };
