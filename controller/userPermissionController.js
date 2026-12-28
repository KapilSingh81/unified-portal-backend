import { sequelize } from "../config/db.config.js";
import ResponseService from "../utils/httpService.js";
import { isUuid, isBool } from "../utils/validate.js";
import { getDirectUserIds, getUserPermissionScope, limitToScope, UNDER_DEALER } from "../utils/moduleAccess.js";
import { logAction } from "../utils/auditLog.js";
import { userModel, menuModel, moduleModel } from "../models/index.js";
import { FLAGS, getEffectivePermissions } from "../utils/permission.js";
import { userPermissionMappingModel } from "../models/userPermissionModel.js";
import { getActor, getSubtreeIds, syncUserPermissions } from "../utils/helper.js";

const NOT_YOURS = 'You can only manage the users under you';

/** Admin: any user. Manufacturer or dealer / reseller: users under them (never themselves, never another dealer's customers), limited to the menus they can hand out. */
const userScope = async (req, userId) => {
    const actor = await getActor(req.userId);
    const scope = await getUserPermissionScope(actor);
    if (scope.error || !scope.flags) return scope;
    const has = (ids) => ids.some((id) => String(id).toLowerCase() === String(userId).toLowerCase());
    const [direct, subtree] = await Promise.all([getDirectUserIds(actor.user.id), getSubtreeIds(actor.user.id)]);
    if (has(direct)) return scope;
    return { error: has(subtree) ? UNDER_DEALER : NOT_YOURS };
};

const NO_FLAGS = Object.fromEntries(FLAGS.map((f) => [f, false]));

// Saves the admin's decision for a user. Rows are stored with the user's current role_id.
// permissions: [] clears all overrides (user follows the role).
const Save = async (req, res) => {
    try {
        const { user_id, permissions } = req.body;
        if (!isUuid(user_id)) return ResponseService.badRequest(res, 'Valid user id is required');
        if (!Array.isArray(permissions)) return ResponseService.badRequest(res, 'permissions must be an array');

        const byMenu = new Map();
        for (const p of permissions) {
            if (!p || !isUuid(p.menu_id)) return ResponseService.badRequest(res, 'Each permission needs a valid menu_id');
            const row = { menu_id: p.menu_id };
            for (const f of FLAGS) {
                if (p[f] !== undefined && !isBool(p[f])) {
                    return ResponseService.badRequest(res, `${f} must be true or false`);
                }
                row[f] = p[f] ?? false;
            }
            if (row.can_add || row.can_edit || row.can_delete) row.can_view = true;
            byMenu.set(p.menu_id, row);
        }
        let rows = [...byMenu.values()];

        const user = await userModel.findOne({ where: { id: user_id, is_deleted: false }, raw: true });
        if (!user) return ResponseService.notFound(res, 'User not found');
        const role_id = user.role_id;

        if (rows.length) {
            const count = await menuModel.count({ where: { id: rows.map((r) => r.menu_id), is_deleted: false } });
            if (count !== rows.length) return ResponseService.badRequest(res, 'One or more menus are invalid');
        }

        const scope = await userScope(req, user_id);
        if (scope.error) return ResponseService.forbidden(res, scope.error);
        rows = limitToScope(rows, scope.flags);
        if (scope.moduleMenus) {
            const sent = new Map(rows.map((r) => [r.menu_id, r]));
            rows = [...scope.moduleMenus.keys()].map((menu_id) => sent.get(menu_id) ?? { menu_id, ...NO_FLAGS });
        }
        const menuScope = scope.moduleMenus ?? scope.flags;
        const where = menuScope ? { user_id, menu_id: [...menuScope.keys()] } : { user_id };

        const oldValues = await userPermissionMappingModel.findAll({ where, raw: true });

        await sequelize.transaction(async (transaction) => {
            await userPermissionMappingModel.destroy({ where, transaction });
            if (rows.length) {
                await userPermissionMappingModel.bulkCreate(rows.map((r) => ({ user_id, role_id, ...r })), { transaction });
            }
        });

        await logAction({
            userId: req.userId, tableName: 'user_permission_mapping', actionType: 'UPDATE',
            recordId: user_id, oldValues, newValues: rows,
        });
         const token = req.headers.authorization?.split(' ')[1];
        const sync = await syncUserPermissions({
            token,
            centralUserId: user_id,
            centralRoleId: role_id,
            permissionVersion: 1,
            permissions: scope.flags
                ? await userPermissionMappingModel.findAll({ where: { user_id }, attributes: ['menu_id', ...FLAGS], raw: true })
                : rows,
        });
        if (!sync.ok) {
            console.error('SyncUserPermissions failed:', sync.error);
        }

        return ResponseService.success(res, 'User permissions saved successfully', { user_id, role_id, permissions: rows });
    } catch (error) {
        return ResponseService.error(res, error.message);
    }
};

// All menus with the user's effective permission, plus what the role gives, so admin can compare.
const List = async (req, res) => {
    try {
        const { user_id } = req.query;
        if (!isUuid(user_id)) return ResponseService.badRequest(res, 'Valid user id is required');

        const user = await userModel.findOne({ where: { id: user_id, is_deleted: false }, raw: true });
        if (!user) return ResponseService.notFound(res, 'User not found');

        const scope = await userScope(req, user_id);
        if (scope.error) return ResponseService.forbidden(res, scope.error);

        const [menus, effective, overrides] = await Promise.all([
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
            getEffectivePermissions(user_id, user.role_id),
            userPermissionMappingModel.findAll({
                where: { user_id, role_id: user.role_id },
                attributes: ['id', 'menu_id'],
                raw: true,
            }),
        ]);

        // For a dealer's customer the role counts only inside a module that was given to the customer itself
        const givenModules = new Set([...effective.values()]
            .filter((p) => p.source === 'user' && p.can_view).map((p) => scope.moduleMenus?.get(p.menu_id)));
        const overrideIdByMenu = new Map(overrides.map((o) => [o.menu_id, o.id]));
        const data = menus.filter((m) => !scope.flags || scope.flags.has(m.id)).map(({ module, ...m }) => {
            const p = scope.moduleMenus && !givenModules.has(m.module_id) ? undefined : effective.get(m.id);
            const flags = Object.fromEntries(FLAGS.map((f) => [f, p?.[f] ?? false]));
            return {
                ...m,
                module_name: module.name,
                checked: FLAGS.some((f) => flags[f]),
                source: p?.source ?? 'none',   // 'user' = admin changed it, 'role' = inherited, 'none'
                permission_id: overrideIdByMenu.get(m.id) ?? null,
                ...flags,
                all_access: FLAGS.every((f) => flags[f]),
            };
        });

        return ResponseService.success(res, 'Success', { user_id, role_id: user.role_id, menus: data });
    } catch (error) {
        return ResponseService.error(res, error.message);
    }
};

// Removes one override so the menu goes back to the role permission.
const remove = async (req, res) => {
    try {
        const { id } = req.params;
        if (!isUuid(id)) return ResponseService.badRequest(res, 'Valid id is required');

        const row = await userPermissionMappingModel.findByPk(id);
        if (!row) return ResponseService.notFound(res, 'Permission mapping not found');

        const scope = await userScope(req, row.user_id);
        if (scope.error) return ResponseService.forbidden(res, scope.error);
        if (scope.flags && !scope.flags.has(row.menu_id)) return ResponseService.forbidden(res, NOT_YOURS);

        const oldValues = row.toJSON();
        // A dealer's customer must not fall back to the role, so the row stays without any right
        if (scope.moduleMenus) await row.update(NO_FLAGS);
        else await row.destroy();
        await logAction({ userId: req.userId, tableName: 'user_permission_mapping', actionType: 'DELETE', recordId: id, oldValues });
        return ResponseService.success(res, 'User permission removed successfully');
    } catch (error) {
        return ResponseService.error(res, error.message);
    }
};

export { Save, List, remove };