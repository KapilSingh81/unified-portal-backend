import { QueryTypes } from "sequelize";
import { sequelize } from "../config/db.config.js";
import ResponseService from "../utils/httpService.js";
import { roleModel, moduleModel, menuModel } from "../models/index.js";
import { userModulePaymentModel } from "../models/paymentModel.js";
import { FLAGS, getEffectivePermissions } from "../utils/permission.js";
import { isUuid } from "../utils/validate.js";

const ADMIN_ROLES = ['admin', 'super admin', 'superadmin'];
const FIXED_SIDEBAR_MODULE_ID = (process.env.SYSTEM_SETUP_MODULE_ID || 'a0b3158b-733b-4e67-8d8e-9b1a8758a5f1').toLowerCase();

/** Fixed sidebar module (matched by stable ID or root '/' URL so renaming it in UI always works). */
export const isFixedSidebarModule = (mod) =>
    Boolean(mod && (String(mod.id).toLowerCase() === FIXED_SIDEBAR_MODULE_ID || mod.url === '/'));

const buildModuleMenuTree = (menus, effective, grantFullAccess, requireExplicitEditAndDelete = false) => {
    const flagsOf = (menuId) =>
        Object.fromEntries(FLAGS.map((flag) => {
            const requiresPermission = requireExplicitEditAndDelete && ['can_edit', 'can_delete'].includes(flag);
            return [flag, (grantFullAccess && !requiresPermission) || effective.get(menuId)?.[flag] === true];
        }));

    // visible menus + their parents
    const menuById = new Map(menus.map((m) => [m.id, m]));
    const visible = new Set();
    for (const m of menus) {
        const p = effective.get(m.id);
        const hasAny = grantFullAccess || (p && FLAGS.some((f) => p[f]));
        if (!hasAny) continue;
        visible.add(m.id);
        let parentId = m.parent_menu_id;
        while (parentId && menuById.has(parentId) && !visible.has(parentId)) {
            visible.add(parentId);
            parentId = menuById.get(parentId).parent_menu_id;
        }
    }

    // build tree
    const nodes = new Map();
    for (const m of menus) {
        if (visible.has(m.id)) nodes.set(m.id, { ...m, ...flagsOf(m.id), children: [] });
    }
    const rootsByModule = new Map();
    for (const node of nodes.values()) {
        const parent = node.parent_menu_id && nodes.get(node.parent_menu_id);
        if (parent) parent.children.push(node);
        else {
            if (!rootsByModule.has(node.module_id)) rootsByModule.set(node.module_id, []);
            rootsByModule.get(node.module_id).push(node);
        }
    }

    // shape that the sidebar (MenuItem) understands
    const toItem = (m) => ({
        id: m.id,
        label: m.name,
        route: m.url ?? undefined,
        iconPath: m.icon ?? undefined,
        can_view: m.can_view,
        can_add: m.can_add,
        can_edit: m.can_edit,
        can_delete: m.can_delete,
        children: m.children.length ? m.children.map(toItem) : undefined,
    });

    return { rootsByModule, toItem };
};

export const buildUserMenus = async (userId, roleId, moduleId = null) => {
    const role = await roleModel.findOne({ where: { id: roleId, is_deleted: false }, raw: true });
    if (!role) return null;
    const isAdmin = ADMIN_ROLES.includes(role.name.trim().toLowerCase());

    if (!moduleId) {
        const defaultMenus = [
            {
                id: 'dashboard',
                label: 'Dashboard',
                route: '/portal/dashboard',
                iconPath: 'fa-solid fa-chart-line',
                section: 'Overview',
                exact: true,
                can_view: true,
                can_add: false,
                can_edit: false,
                can_delete: false,
            },
            {
                id: 'subscriptions',
                label: 'Subscriptions',
                route: '/portal/subscriptions',
                iconPath: 'fa-solid fa-layer-group',
                section: 'Overview',
                exact: true,
                can_view: true,
                can_add: false,
                can_edit: false,
                can_delete: false,
            },
        ];

        const activeModules = await moduleModel.findAll({
            where: { is_deleted: false, status: true },
            attributes: ['id', 'name', 'url', 'icon'],
            order: [['name', 'ASC']],
            raw: true,
        });
        const sidebarModules = activeModules.filter(isFixedSidebarModule);

        if (sidebarModules.length) {
            const sidebarModuleIds = sidebarModules.map((m) => m.id);
            const allSidebarMenus = await menuModel.findAll({
                where: { module_id: sidebarModuleIds, is_deleted: false, status: true },
                attributes: ['id', 'name', 'url', 'icon', 'module_id', 'parent_menu_id'],
                order: [['name', 'ASC']],
                raw: true,
            });
            const effective = isAdmin ? new Map() : await getEffectivePermissions(userId, roleId);
            const menusByModule = new Map();
            for (const menu of allSidebarMenus) {
                if (!menusByModule.has(menu.module_id)) menusByModule.set(menu.module_id, []);
                menusByModule.get(menu.module_id).push(menu);
            }

            for (const mod of sidebarModules) {
                const modMenus = menusByModule.get(mod.id) ?? [];
                if (!modMenus.length) continue;

                const { rootsByModule, toItem } = buildModuleMenuTree(modMenus, effective, isAdmin);
                const roots = rootsByModule.get(mod.id) ?? [];
                if (roots.length) {
                    defaultMenus.push({
                        id: mod.id,
                        label: mod.name,
                        iconPath: mod.icon ?? undefined,
                        section: 'Overview',
                        can_view: true,
                        can_add: isAdmin,
                        can_edit: isAdmin,
                        can_delete: isAdmin,
                        children: roots.map(toItem),
                    });
                }
            }
        }

        return { is_admin: isAdmin, menus: defaultMenus, modules: defaultMenus };
    }

    const modules = await moduleModel.findAll({
        where: { id: moduleId, is_deleted: false, status: true },
        attributes: ['id', 'name', 'url', 'icon'],
        order: [['name', 'ASC']],
        raw: true,
    });
    if (!modules.length) {
        return { notFound: true };
    }

    const isSidebarModule = isFixedSidebarModule(modules[0]);

    if (!isAdmin && !isSidebarModule) {
        const now = new Date();
        const payments = await userModulePaymentModel.findAll({
            where: { user_id: userId, module_id: moduleId, is_paid: true },
            attributes: ['expires_at'],
            raw: true,
        });
        const hasActivePayment = payments.some((p) => !p.expires_at || new Date(p.expires_at) > now);
        if (!hasActivePayment) {
            return { paymentRequired: true, module: modules[0], is_admin: false, menus: [], modules: [] };
        }
    }

    const moduleIds = modules.map((m) => m.id);

    const menus = moduleIds.length
        ? await menuModel.findAll({
            where: { is_deleted: false, status: true, module_id: moduleIds },
            attributes: ['id', 'name', 'url', 'icon', 'module_id', 'parent_menu_id'],
            order: [['name', 'ASC']],
            raw: true,
        })
        : [];

    if (modules[0].name === 'Inventory Section') {
        const order = new Map([
            'Upload Device', 'Devices', 'Inventory', 'Backend Master', 'Product Type Master',
            'Product Master', 'Device Make Master', 'Device Make Model Master', 'Sim Profile Master',
        ].map((name, index) => [name, index]));
        menus.sort((a, b) => (order.get(a.name) ?? order.size) - (order.get(b.name) ?? order.size));
    }

    if (modules[0].name === 'Fitment Section') {
        const [schema] = await sequelize.query(
            "SELECT COL_LENGTH('dbo.menu_master', 'display_order') AS column_length",
            { type: QueryTypes.SELECT }
        );
        if (schema.column_length) {
            const positions = await sequelize.query(
                "SELECT id, display_order FROM dbo.menu_master WHERE module_id = :moduleId AND display_order IS NOT NULL",
                { replacements: { moduleId }, type: QueryTypes.SELECT }
            );
            const order = new Map(positions.map(({ id, display_order }) => [id, display_order]));
            menus.sort((a, b) => (order.get(a.id) ?? Number.MAX_SAFE_INTEGER) - (order.get(b.id) ?? Number.MAX_SAFE_INTEGER));
        }
    }
    const effective = isAdmin ? new Map() : await getEffectivePermissions(userId, roleId);
    const hasExplicitModulePerms = !isAdmin && menus.some((m) => effective.has(m.id));
    const grantFullAccess = isAdmin || (!isSidebarModule && !hasExplicitModulePerms);

    const requireExplicitEditAndDelete = !isAdmin && ['Inventory Section', 'Fitment Section'].includes(modules[0].name);
    const { rootsByModule, toItem } = buildModuleMenuTree(menus, effective, grantFullAccess, requireExplicitEditAndDelete);

    const modulesWithMenus = new Set(menus.map((m) => m.module_id));

    const data = modules
        .filter((m) => !modulesWithMenus.has(m.id) || rootsByModule.has(m.id))
        .map((m) => {
            const roots = rootsByModule.get(m.id) ?? [];
            return roots.length
                ? { id: m.id, label: m.name, iconPath: m.icon ?? undefined, children: roots.map(toItem) }
                : { id: m.id, label: m.name, route: m.url ?? undefined, iconPath: m.icon ?? undefined };
        });

    const roots = rootsByModule.get(moduleId) ?? [];
    const moduleMenus = roots.length
        ? roots.map(toItem)
        : (!modulesWithMenus.has(moduleId) && modules[0].url
            ? [{
                id: modules[0].id,
                label: modules[0].name,
                route: modules[0].url,
                iconPath: modules[0].icon ?? undefined,
                can_view: true,
                can_add: isAdmin,
                can_edit: isAdmin,
                can_delete: isAdmin,
            }]
            : []);

    return {
        is_admin: isAdmin,
        module: modules[0],
        menus: moduleMenus,
        modules: data,
    };
};

const MyMenus = async (req, res) => {
    try {
        const moduleId = req.query.module_id || req.params.module_id || null;
        if (moduleId && !isUuid(moduleId)) {
            return ResponseService.badRequest(res, 'Valid module id is required');
        }
        const result = await buildUserMenus(req.userId, req.roleId, moduleId);
        if (!result) return ResponseService.notFound(res, 'Role not found');
        if (result.notFound) return ResponseService.notFound(res, 'Module not found');
        if (result.paymentRequired) {
            return ResponseService.forbidden(res, 'Please complete the payment to use this module');
        }
        return ResponseService.success(res, 'Success', result);
    } catch (error) {
        console.error('MyMenus error:', error);
        return ResponseService.error(res, error.message);
    }
};

export { MyMenus };