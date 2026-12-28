import { Op } from "sequelize";
import { sequelize } from "../config/db.config.js";
import ResponseService from "../utils/httpService.js";
import { isUuid } from "../utils/validate.js";
import { logAction } from "../utils/auditLog.js";
import { menuModel, roleModel, rolePermissionMappingModel, userModel } from "../models/index.js";
import { userPermissionMappingModel } from "../models/userPermissionModel.js";
import { getActor, getSubtreeIds, syncUserPermissions } from "../utils/helper.js";
import { FLAGS } from "../utils/permission.js";
import { getDealerGrantable, getDirectUserIds, getGrantable, UNDER_DEALER } from "../utils/moduleAccess.js";
import { canGiveModules, canManageRole, canSubscribe, roleTypeOf } from "../utils/userType.js";

const NOT_ALLOWED = 'Only a manufacturer, dealer, distributor or reseller can give modules to users';
const ATTRS = ['menu_id', ...FLAGS];
const lc = (v) => String(v).toLowerCase();

/** none / view / full, or custom when the menus were set one by one in Role or User Wise Permission. */
const levelOf = (menus, flags, rowOf) => {
    const rows = menus.map((m) => ({ row: rowOf(m.id), allowed: flags.get(m.id) }));
    if (!rows.some(({ row }) => row?.can_view)) return 'none';
    if (rows.every(({ row, allowed }) => FLAGS.every((f) => !allowed[f] || row?.[f]))) return 'full';
    if (rows.every(({ row }) => row?.can_view && !row.can_add && !row.can_edit && !row.can_delete)) return 'view';
    return 'custom';
};

const byOwner = (rows, key) => {
    const map = new Map();
    for (const r of rows) {
        if (!map.has(lc(r[key]))) map.set(lc(r[key]), new Map());
        map.get(lc(r[key])).set(r.menu_id, r);
    }
    return map;
};

/**
 * The modules the logged-in user can hand out, and who has each of them.
 * Manufacturer: bought modules, for the roles and users below. Dealer / distributor / reseller: modules they were given, for their customers.
 */
const List = async (req, res) => {
    try {
        const actor = await getActor(req.userId);
        if (!actor || !canGiveModules(actor.user.role)) return ResponseService.forbidden(res, NOT_ALLOWED);

        const isOwner = canSubscribe(actor.user.role);
        const [{ modules, flags }, companyRoles, direct] = await Promise.all([
            isOwner ? getGrantable(actor) : getDealerGrantable(actor),
            roleModel.findAll({
                where: { company_id: actor.user.company_id, is_deleted: false, status: true },
                attributes: ['id', 'name', 'rolename', 'company_id'], order: [['rolename', 'ASC']], raw: true,
            }),
            getDirectUserIds(actor.user.id),
        ]);
        // Roles belong to the whole company, so a dealer works only with single users
        const roles = isOwner ? companyRoles.filter((role) => canManageRole(actor, role)) : [];
        const users = direct.length ? await userModel.findAll({
            where: { id: { [Op.in]: direct }, is_deleted: false },
            attributes: ['id', 'user_name', 'first_name', 'last_name', 'role_id'],
            order: [['first_name', 'ASC'], ['user_name', 'ASC']], raw: true,
        }) : [];

        const roleIds = [...new Set([...roles.map((r) => r.id), ...users.map((u) => u.role_id)])];
        const [roleRows, userRows] = await Promise.all([
            roleIds.length ? rolePermissionMappingModel.findAll({ where: { role_id: roleIds }, attributes: ['role_id', ...ATTRS], raw: true }) : [],
            users.length ? userPermissionMappingModel.findAll({ where: { user_id: users.map((u) => u.id) }, attributes: ['user_id', 'role_id', ...ATTRS], raw: true }) : [],
        ]);
        const permsOfRole = byOwner(roleRows, 'role_id');
        const roleOfUser = new Map(users.map((u) => [lc(u.id), lc(u.role_id)]));
        // Rows of an earlier role do not count, same as getEffectivePermissions
        const permsOfUser = byOwner(userRows.filter((r) => roleOfUser.get(lc(r.user_id)) === lc(r.role_id)), 'user_id');
        const roleName = new Map(companyRoles.map((r) => [lc(r.id), r.rolename || r.name]));

        // A role gives nothing to a dealer's customers, see getInheritedModules
        const ofRole = (user) => (isOwner ? permsOfRole.get(lc(user.role_id)) : undefined);

        return ResponseService.success(res, 'Success', {
            can_buy: isOwner,
            modules: modules.map(({ menus, ...m }) => ({ ...m, menus: menus.map((x) => x.name) })),
            roles: roles.map((role) => {
                const perms = permsOfRole.get(lc(role.id));
                return {
                    id: role.id,
                    name: role.rolename || role.name,
                    type: roleTypeOf(role),
                    user_count: users.filter((u) => lc(u.role_id) === lc(role.id)).length,
                    access: Object.fromEntries(modules.map((m) => [m.id, levelOf(m.menus, flags, (id) => perms?.get(id))])),
                };
            }),
            users: users.map((user) => {
                const own = permsOfUser.get(lc(user.id));
                const fromRole = ofRole(user);
                return {
                    id: user.id,
                    name: [user.first_name, user.last_name].filter(Boolean).join(' ') || user.user_name,
                    user_name: user.user_name,
                    role_name: roleName.get(lc(user.role_id)) ?? '',
                    // 'role' = nothing set for this user, follows the role
                    access: Object.fromEntries(modules.map((m) => [m.id, m.menus.some((x) => own?.has(x.id))
                        ? levelOf(m.menus, flags, (id) => own.get(id) ?? fromRole?.get(id))
                        : (isOwner ? 'role' : 'none')])),
                    role_access: Object.fromEntries(modules.map((m) => [m.id, levelOf(m.menus, flags, (id) => fromRole?.get(id))])),
                };
            }),
        });
    } catch (error) {
        return ResponseService.error(res, error.message);
    }
};

/** Gives one module to a role or a user, or takes it back. Other modules are not touched. */
const Save = async (req, res) => {
    try {
        const { target, id, module_id, access } = req.body ?? {};
        const isUser = target === 'user';
        const actor = await getActor(req.userId);
        if (!actor || !canGiveModules(actor.user.role)) return ResponseService.forbidden(res, NOT_ALLOWED);
        const isOwner = canSubscribe(actor.user.role);

        if (!isUser && target !== 'role') return ResponseService.badRequest(res, 'target must be role or user');
        if (!isUser && !isOwner) return ResponseService.forbidden(res, 'You can give modules only to your own customers');
        if (!isUuid(id)) return ResponseService.badRequest(res, `Valid ${target} id is required`);
        if (!isUuid(module_id)) return ResponseService.badRequest(res, 'Valid module id is required');
        if (!['none', 'view', 'full', ...(isUser && isOwner ? ['role'] : [])].includes(access)) {
            return ResponseService.badRequest(res, 'Access is not valid');
        }

        const { modules, flags } = await (isOwner ? getGrantable(actor) : getDealerGrantable(actor));
        const module = modules.find((m) => lc(m.id) === lc(module_id));
        if (!module) {
            return ResponseService.forbidden(res, isOwner ? 'You do not have a running subscription of this module' : 'This module has not been given to you');
        }

        let user = null;
        if (isUser) {
            const [direct, subtree] = await Promise.all([getDirectUserIds(actor.user.id), getSubtreeIds(actor.user.id)]);
            if (!subtree.some((x) => lc(x) === lc(id))) return ResponseService.notFound(res, 'User not found under you');
            if (!direct.some((x) => lc(x) === lc(id))) return ResponseService.forbidden(res, UNDER_DEALER);
            user = await userModel.findOne({ where: { id, is_deleted: false }, raw: true });
            if (!user) return ResponseService.notFound(res, 'User not found under you');
        } else {
            const role = await roleModel.findOne({ where: { id, is_deleted: false } });
            if (!role || !canManageRole(actor, role)) return ResponseService.notFound(res, 'Role not found under you');
        }

        const model = isUser ? userPermissionMappingModel : rolePermissionMappingModel;
        const owner = isUser ? { user_id: user.id } : { role_id: id };
        const menuIds = (await menuModel.findAll({ where: { module_id: module.id }, attributes: ['id'], raw: true })).map((m) => m.id);
        const where = { ...owner, menu_id: menuIds };

        // 'none' for a user needs rows too: without them the user would follow the role again
        // A dealer's rows cover the whole module, so a menu the dealer does not have cannot come in through the role
        const own = new Set(module.menus.map((m) => m.id));
        const rows = access === 'role' || (access === 'none' && !isUser) ? [] : (isOwner ? [...own] : menuIds).map((menuId) => ({
            ...owner,
            ...(isUser ? { role_id: user.role_id } : {}),
            menu_id: menuId,
            ...Object.fromEntries(FLAGS.map((f) => [f, own.has(menuId)
                && (access === 'full' ? flags.get(menuId)[f] : access === 'view' && f === 'can_view')])),
        }));

        const oldValues = await model.findAll({ where, raw: true });
        await sequelize.transaction(async (transaction) => {
            await model.destroy({ where, transaction });
            if (rows.length) await model.bulkCreate(rows, { transaction });
        });
        await logAction({
            userId: req.userId, tableName: isUser ? 'user_permission_mapping' : 'role_permission_mapping',
            actionType: 'UPDATE', recordId: id, oldValues, newValues: { module: module.name, access, rows },
        });

        if (isUser && process.env.VAHAN_AUTH_URL) {
            const permissions = await userPermissionMappingModel.findAll({ where: { user_id: user.id }, attributes: ATTRS, raw: true });
            syncUserPermissions({
                token: req.headers.authorization?.split(' ')[1],
                centralUserId: user.id, centralRoleId: user.role_id, permissionVersion: 1, permissions,
            }).then((sync) => { if (!sync.ok) console.error('SyncUserPermissions failed:', sync.error); });
        }
        return ResponseService.success(res, access === 'none' ? 'Module access removed' : 'Module access saved');
    } catch (error) {
        return ResponseService.error(res, error.message);
    }
};

export { List, Save };
