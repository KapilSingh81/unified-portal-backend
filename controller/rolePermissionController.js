import { sequelize } from "../config/db.config.js";
import ResponseService from "../utils/httpService.js";
import { isUuid, isBool } from "../utils/validate.js";
import { getPermissionScope, limitToScope } from "../utils/moduleAccess.js";
import { getActor } from "../utils/helper.js";
import { canManageRole } from "../utils/userType.js";
import { logAction } from "../utils/auditLog.js";
import { roleModel, menuModel, moduleModel, rolePermissionMappingModel } from "../models/index.js";

const NOT_YOURS = 'You can only manage the roles under you in your own company';

/** Admin: any role. Manufacturer: roles under them, limited to the menus they can hand out. */
const roleScope = async (req, role) => {
    const actor = await getActor(req.userId);
    const scope = await getPermissionScope(actor);
    return !scope.error && !canManageRole(actor, role) ? { error: NOT_YOURS } : scope;
};

const FLAGS = ['can_view', 'can_add', 'can_edit', 'can_delete'];

// Replaces the full set of menus + permissions of a role. permissions: [] removes everything.
const Save = async (req, res) => {
    try {
        const { role_id, permissions } = req.body;
        if (!isUuid(role_id)) return ResponseService.badRequest(res, 'Valid role id is required');
        if (!Array.isArray(permissions)) return ResponseService.badRequest(res, 'permissions must be an array');

        const byMenu = new Map();
        for (const p of permissions) {
            if (!p || !isUuid(p.menu_id)) return ResponseService.badRequest(res, 'Each permission needs a valid menu_id');

            const row = { menu_id: p.menu_id };
            const anyFlagSent = FLAGS.some((f) => p[f] !== undefined);
            for (const f of FLAGS) {
                if (p[f] !== undefined && !isBool(p[f])) {
                    return ResponseService.badRequest(res, `${f} must be true or false`);
                }
                row[f] = p[f] ?? false;
            }
            if (!anyFlagSent) row.can_view = true;
            if (row.can_add || row.can_edit || row.can_delete) row.can_view = true;

            byMenu.set(p.menu_id, row);
        }
        let rows = [...byMenu.values()];

        const role = await roleModel.findOne({ where: { id: role_id, is_deleted: false } });
        if (!role) return ResponseService.notFound(res, 'Role not found');

        if (rows.length) {
            const count = await menuModel.count({ where: { id: rows.map((r) => r.menu_id), is_deleted: false } });
            if (count !== rows.length) {
                return ResponseService.badRequest(res, 'One or more menus are invalid');
            }
        }

        const scope = await roleScope(req, role);
        if (scope.error) return ResponseService.forbidden(res, scope.error);
        rows = limitToScope(rows, scope.flags);
        // A manufacturer replaces only the menus they see; the others stay as the admin left them
        const where = scope.flags ? { role_id, menu_id: [...scope.flags.keys()] } : { role_id };

        const oldValues = await rolePermissionMappingModel.findAll({ where, raw: true });

        await sequelize.transaction(async (transaction) => {
            await rolePermissionMappingModel.destroy({ where, transaction });
            if (rows.length) {
                await rolePermissionMappingModel.bulkCreate(rows.map((r) => ({ role_id, ...r })), { transaction });
            }
        });

        await logAction({
            userId: req.userId, tableName: 'role_permission_mapping', actionType: 'UPDATE',
            recordId: role_id, oldValues, newValues: rows,
        });
        return ResponseService.success(res, 'Role permissions saved successfully', { role_id, permissions: rows });
    } catch (error) {
        return ResponseService.error(res, error.message);
    }
};

// All menus with module name. checked = menu mapped to the role.
const List = async (req, res) => {
    try {
        const { role_id } = req.query;
        if (!isUuid(role_id)) return ResponseService.badRequest(res, 'Valid role id is required');

        const role = await roleModel.findOne({ where: { id: role_id, is_deleted: false } });
        if (!role) return ResponseService.notFound(res, 'Role not found');
        const scope = await roleScope(req, role);
        if (scope.error) return ResponseService.forbidden(res, scope.error);

        const [menus, permissions] = await Promise.all([
            menuModel.findAll({
                where: { is_deleted: false },
                attributes: ['id', 'name', 'url', 'icon', 'module_id', 'parent_menu_id'],
                include: [{
                    model: moduleModel, as: 'module', attributes: ['name'],
                    required: true, where: { is_deleted: false },
                }],
                order: [['name', 'ASC']],
                raw: true,
                nest: true,
            }),
            rolePermissionMappingModel.findAll({
                where: { role_id },
                attributes: ['id', 'menu_id', ...FLAGS],
                raw: true,
            }),
        ]);

        const permByMenu = new Map(permissions.map((p) => [p.menu_id, p]));
        const data = menus.filter((m) => !scope.flags || scope.flags.has(m.id)).map(({ module, ...m }) => {
            const p = permByMenu.get(m.id);
            const flags = Object.fromEntries(FLAGS.map((f) => [f, p?.[f] ?? false]));
            return {
                ...m,
                module_name: module.name,
                checked: !!p,
                permission_id: p?.id ?? null,
                ...flags,
                all_access: FLAGS.every((f) => flags[f]),
            };
        });

        return ResponseService.success(res, 'Success', data);
    } catch (error) {
        return ResponseService.error(res, error.message);
    }
};

const remove = async (req, res) => {
    try {
        const { id } = req.params;
        if (!isUuid(id)) return ResponseService.badRequest(res, 'Valid id is required');

        const row = await rolePermissionMappingModel.findByPk(id);
        if (!row) return ResponseService.notFound(res, 'Permission mapping not found');

        const role = await roleModel.findByPk(row.role_id);
        const scope = await roleScope(req, role);
        if (scope.error) return ResponseService.forbidden(res, scope.error);
        if (scope.flags && !scope.flags.has(row.menu_id)) return ResponseService.forbidden(res, NOT_YOURS);

        const oldValues = row.toJSON();
        await row.destroy();
        await logAction({ userId: req.userId, tableName: 'role_permission_mapping', actionType: 'DELETE', recordId: id, oldValues });
        return ResponseService.success(res, 'Permission mapping removed successfully');
    } catch (error) {
        return ResponseService.error(res, error.message);
    }
};

export { Save, List, remove };