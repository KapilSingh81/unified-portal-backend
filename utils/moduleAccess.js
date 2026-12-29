import { QueryTypes } from "sequelize";
import { sequelize } from "../config/db.config.js";
import { menuModel, moduleModel, roleModel, userModel } from "../models/index.js";
import { userModulePaymentModel } from "../models/paymentModel.js";
import { canShowDriverMenu, FLAGS, getEffectivePermissions } from "./permission.js";
import { getSubtreeIds } from "./helper.js";
import { canSubscribe, isResellerRole, roleTypeOf, seesAllRoles, USER_TYPES } from "./userType.js";

/**
 * Module access: a Manufacturer buys modules (user_module_payment) and hands them to the users below,
 * by role (role_permission_mapping) or for one user (user_permission_mapping). So everyone else can open a
 * module only while their manufacturer's subscription runs AND a menu of it was given to them.
 * Users under a Dealer / Distributor / Reseller are that firm's own: the Manufacturer cannot give them modules,
 * the firm itself passes on the modules it was given. When the firm loses a module, its users lose it too; their
 * permission rows stay, so the module is back as soon as the firm has it again.
 */

const FIXED_SIDEBAR_MODULE_ID = (process.env.SYSTEM_SETUP_MODULE_ID || 'a0b3158b-733b-4e67-8d8e-9b1a8758a5f1').toLowerCase();
const lc = (v) => String(v).toLowerCase();

/** Fixed sidebar module (matched by stable ID or root '/' URL so renaming it in UI always works). */
export const isFixedSidebarModule = (mod) =>
    Boolean(mod && (lc(mod.id) === FIXED_SIDEBAR_MODULE_ID || mod.url === '/'));

/** Role Master is for admins only, even when a permission row gives the menu to someone else. Matched by URL, not by name. */
export const isAdminOnlyMenu = (menu) => /\/role-master\/?$/i.test(menu.url ?? '');

/** Roles belong to the whole company, so Role Wise Permission is only for admins and the Manufacturer. */
export const isMenuClosedForRole = (menu, role) =>
    isAdminOnlyMenu(menu) || (/\/role-menu-permission\/?$/i.test(menu.url ?? '') && !canSubscribe(role));

/** Modules whose pages need explicit edit/delete grants, identified by menu URL (not by renameable name). */
const STRICT_URL_PREFIXES = ['/portal/inventory/', '/portal/fitment/'];
export const needsExplicitEdit = (menus) =>
    menus.some((m) => STRICT_URL_PREFIXES.some((prefix) => m.url?.startsWith(prefix)));

/** Running subscriptions a user bought: module id (lower case) -> expiry date or null. */
const paidModules = async (userId) => {
    const rows = await userModulePaymentModel.findAll({
        where: { user_id: userId, is_paid: true }, attributes: ['module_id', 'expires_at'], raw: true,
    });
    const now = new Date();
    return new Map(rows
        .filter((p) => !p.expires_at || new Date(p.expires_at) > now)
        .map((p) => [lc(p.module_id), p.expires_at ?? null]));
};

export const UNDER_DEALER = 'This user is under a dealer, distributor or reseller, so you cannot give modules directly';

/** Users someone can give modules to: everyone below them except the users of a dealer / distributor / reseller below. */
export const getDirectUserIds = async (rootId) => {
    const ids = await getSubtreeIds(rootId);
    if (!ids.length) return [];
    const users = await userModel.findAll({
        where: { id: ids }, attributes: ['id', 'parentId'],
        include: [{ model: roleModel, as: 'role', attributes: ['name', 'rolename'] }],
    });
    const byId = new Map(users.map((u) => [lc(u.id), u]));
    const isDirect = (user) => {
        const seen = new Set();
        for (let p = byId.get(lc(user.parentId)); p && !seen.has(p); p = byId.get(lc(p.parentId))) {
            if (isResellerRole(p.role)) return false;
            seen.add(p);
        }
        return true;
    };
    return users.filter(isDirect).map((u) => u.id);
};

/** Nearest active Manufacturer above this user: { id, dealer }, or null. dealer = nearest dealer / reseller in between, or null. */
const findManufacturer = async (userId) => {
    const rows = await sequelize.query(
        `WITH up AS (
            SELECT id, parentId, role_id, status, is_deleted, 0 AS lvl FROM user_master WHERE id = :userId
            UNION ALL
            SELECT p.id, p.parentId, p.role_id, p.status, p.is_deleted, u.lvl + 1
            FROM user_master p INNER JOIN up u ON p.id = u.parentId
            WHERE u.id <> u.parentId AND u.lvl < 50
        )
        SELECT up.id, up.role_id, up.status, up.is_deleted, r.name, r.rolename
        FROM up INNER JOIN role_master r ON r.id = up.role_id
        WHERE up.lvl > 0 ORDER BY up.lvl OPTION (MAXRECURSION 100)`,
        { replacements: { userId }, type: QueryTypes.SELECT }
    );
    const index = rows.findIndex((r) => roleTypeOf(r) === USER_TYPES.MANUFACTURER);
    const owner = rows[index];
    return owner && owner.status && !owner.is_deleted
        ? { id: owner.id, dealer: rows.slice(0, index).find(isResellerRole) ?? null }
        : null;
};

/** The modules in use: active ones without the fixed System Setup. The dashboard and the module dropdown both show these. */
export const activeModules = async () => (await moduleModel.findAll({
    where: { is_deleted: false, status: true }, attributes: ['id', 'name', 'url', 'icon'],
    order: [['name', 'ASC']], raw: true,
})).filter((m) => !isFixedSidebarModule(m));

/** Running modules of the manufacturer above this user, given to this user or not: { owner, modules }, or null. */
const getOwnerModules = async (userId) => {
    const owner = await findManufacturer(userId);
    if (!owner) return null;
    const [paid, modules] = await Promise.all([paidModules(owner.id), activeModules()]);
    const owned = modules.filter((m) => paid.has(lc(m.id)));
    const menus = owned.length ? await menuModel.findAll({
        where: { module_id: owned.map((m) => m.id), is_deleted: false, status: true },
        attributes: ['id', 'name', 'url', 'icon', 'module_id', 'parent_menu_id', 'display_order'],
        order: [['name', 'ASC']], raw: true,
    }) : [];
    return {
        owner,
        modules: owned.map((module) => ({
            module, menus: menus.filter((m) => lc(m.module_id) === lc(module.id)), expires_at: paid.get(lc(module.id)),
        })),
    };
};

/**
 * Modules this user got from their manufacturer: module id -> { module, menus, expires_at }.
 * Empty for a Manufacturer and for admins, who do not depend on anyone else.
 */
export const getInheritedModules = async (userId, role, effective) => {
    const result = new Map();
    if (seesAllRoles({ isAdmin: false, user: { role } }) || canSubscribe(role)) return result;

    const above = await getOwnerModules(userId);
    if (!above) return result;
    // A role's modules are for the manufacturer's own users, not for the customers of a dealer with the same role
    const { dealer } = above.owner;
    const given = (p) => p?.can_view && (!dealer || p.source === 'user');
    const dealerModules = dealer
        ? await getInheritedModules(dealer.id, dealer, await getEffectivePermissions(dealer.id, dealer.role_id))
        : null;
    for (const item of above.modules) {
        if (dealerModules && !dealerModules.has(item.module.id)) continue;
        if (item.menus.some((m) => given(effective.get(m.id)))) result.set(item.module.id, item);
    }
    return result;
};

/**
 * For the API permission checks: tells if a menu's module is closed for this user, whatever permission rows exist.
 * Modules that are switched off in Module Master are not for sale, so they are never closed here.
 */
export const getClosedModuleCheck = async (userId, role, effective) => {
    if (seesAllRoles({ isAdmin: false, user: { role } }) || canSubscribe(role)) return () => false;
    const [own, inherited, modules] = await Promise.all([
        paidModules(userId), getInheritedModules(userId, role, effective), activeModules(),
    ]);
    const open = new Set([...own.keys(), ...[...inherited.keys()].map(lc)]);
    const closed = new Set(modules.map((m) => lc(m.id)).filter((id) => !open.has(id)));
    return (moduleId) => closed.has(lc(moduleId));
};

/**
 * What a Manufacturer can hand out: { modules: [{ id, name, icon, expires_at, menus }], flags: Map(menu id -> allowed flags) }.
 * Nobody can give more than they have. `flags` also covers the System Setup menus the Manufacturer holds.
 */
export const getGrantable = async (actor) => {
    const { id: userId, role_id } = actor.user;
    const [effective, paid, modules, menus] = await Promise.all([
        getEffectivePermissions(userId, role_id),
        paidModules(userId),
        moduleModel.findAll({
            where: { is_deleted: false, status: true }, attributes: ['id', 'name', 'url', 'icon'], order: [['name', 'ASC']], raw: true,
        }),
        menuModel.findAll({
            where: { is_deleted: false, status: true }, attributes: ['id', 'name', 'url', 'module_id'], order: [['name', 'ASC']], raw: true,
        }),
    ]);

    const flags = new Map();
    const result = [];
    for (const module of modules) {
        const fixed = isFixedSidebarModule(module);
        if (!fixed && !paid.has(lc(module.id))) continue;
        const all = menus.filter((m) => lc(m.module_id) === lc(module.id));
        // Same default as the menu API: a bought module without any permission rows is fully open
        const open = !fixed && !all.some((m) => effective.has(m.id));
        const strict = needsExplicitEdit(all);
        const own = [];
        for (const menu of all) {
            if (isAdminOnlyMenu(menu) || !canShowDriverMenu(menu, effective)) continue;
            const allowed = Object.fromEntries(FLAGS.map((f) => [f,
                open ? !(strict && ['can_edit', 'can_delete'].includes(f)) : effective.get(menu.id)?.[f] === true]));
            if (!allowed.can_view) continue;
            flags.set(menu.id, allowed);
            own.push(menu);
        }
        if (!fixed && own.length) {
            result.push({ id: module.id, name: module.name, icon: module.icon, expires_at: paid.get(lc(module.id)), menus: own });
        }
    }
    return { modules: result, flags };
};

/**
 * What a dealer / distributor / reseller can hand out, same shape as getGrantable: the menus they can open themselves.
 */
export const getDealerGrantable = async (actor) => {
    const { id: userId, role_id, role } = actor.user;
    const effective = await getEffectivePermissions(userId, role_id);
    const inherited = await getInheritedModules(userId, role, effective);

    const flags = new Map();
    const modules = [...inherited.values()].map(({ module, menus, expires_at }) => {
        const own = menus.filter((m) => canShowDriverMenu(m, effective) && effective.get(m.id)?.can_view);
        for (const menu of own) {
            flags.set(menu.id, Object.fromEntries(FLAGS.map((f) => [f, effective.get(menu.id)[f] === true])));
        }
        return { id: module.id, name: module.name, icon: module.icon, expires_at, menus: own };
    }).filter((m) => m.menus.length);
    return { modules, flags };
};

/**
 * Who may use the Role Wise Permission API, and User Wise Permission together with getUserPermissionScope.
 * Admin: everything (null). Manufacturer: only the menus they can hand out. Everyone else: { error }.
 */
export const getPermissionScope = async (actor) => {
    if (!actor) return { error: 'User not found' };
    if (seesAllRoles(actor)) return { flags: null };
    if (!canSubscribe(actor.user.role)) return { error: 'Only an admin or a manufacturer can manage permissions' };
    return { flags: (await getGrantable(actor)).flags };
};

/**
 * User Wise Permission is also open to a dealer / distributor / reseller, for the menus they can open themselves.
 * A role gives nothing to their customers (see getInheritedModules), so `moduleMenus` (menu id -> module id) lists
 * every menu of those modules: saving writes a row for each, and no menu can come in through the role.
 */
export const getUserPermissionScope = async (actor) => {
    if (!actor || seesAllRoles(actor) || !isResellerRole(actor.user.role)) return getPermissionScope(actor);
    const { modules, flags } = await getDealerGrantable(actor);
    const menus = modules.length ? await menuModel.findAll({
        where: { module_id: modules.map((m) => m.id) }, attributes: ['id', 'module_id'], raw: true,
    }) : [];
    return { flags, moduleMenus: new Map(menus.map((m) => [m.id, m.module_id])) };
};

/** Cuts each row down to what the giver has; menus outside the scope are dropped. */
export const limitToScope = (rows, flags) => flags
    ? rows.filter((r) => flags.has(r.menu_id)).map((r) => ({
        ...r, ...Object.fromEntries(FLAGS.map((f) => [f, r[f] && flags.get(r.menu_id)[f]])),
    }))
    : rows;
