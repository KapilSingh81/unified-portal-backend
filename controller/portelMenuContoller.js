import ResponseService from "../utils/httpService.js";
import { roleModel, moduleModel, menuModel } from "../models/index.js";
import { userModulePaymentModel } from "../models/paymentModel.js";
import { FLAGS, getEffectivePermissions, canShowDriverMenu } from "../utils/permission.js";
import { isUuid } from "../utils/validate.js";
import { canGiveModules, canMakeDevicePlans, canSendPromotions, canSubscribe, getWalletRole, isCustomer, isWalletBuyer } from "../utils/userType.js";
import { getInheritedModules, isFixedSidebarModule, isMenuClosedForRole, needsExplicitEdit } from "../utils/moduleAccess.js";

export { isFixedSidebarModule };

const ADMIN_ROLES = ['admin', 'super admin', 'superadmin'];
const byDisplayOrder = (a, b) =>
    (a.display_order ?? Number.MAX_SAFE_INTEGER) - (b.display_order ?? Number.MAX_SAFE_INTEGER);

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
            // Manufacturer: plans and payment. Admin: opens every module. No other role has this page.
            ...(isAdmin || canSubscribe(role) ? [{
                id: 'subscriptions',
                label: canSubscribe(role) ? 'Subscriptions' : 'Modules',
                route: '/portal/subscriptions',
                iconPath: 'fa-solid fa-layer-group',
                section: 'Overview',
                exact: true,
                can_view: true,
                can_add: false,
                can_edit: false,
                can_delete: false,
            }] : []),
            ...(!isAdmin && canGiveModules(role) ? [{
                id: 'module-access',
                label: 'Module Access',
                route: '/portal/module-access',
                iconPath: 'fa-solid fa-user-lock',
                section: 'Overview',
                exact: true,
                can_view: true,
                can_add: false,
                can_edit: true,
                can_delete: false,
            }] : []),
            // Points and UPI payments: every role that buys or sells
            ...(getWalletRole(role) ? [{
                id: 'account',
                label: 'Account',
                route: '/portal/account',
                iconPath: 'fa-solid fa-wallet',
                section: 'Overview',
                exact: true,
                can_view: true,
                can_add: true,
                can_edit: true,
                can_delete: false,
            }] : []),
            ...(getWalletRole(role) ? [{
                id: 'device-orders',
                label: 'Device Orders',
                route: '/portal/device-orders',
                iconPath: 'fa-solid fa-truck',
                section: 'Overview',
                exact: true,
                can_view: true,
                can_add: true,
                can_edit: true,
                can_delete: false,
            }] : []),
            ...(canSendPromotions(role) ? [{
                id: 'promotional-messages',
                label: 'Promotional Messages',
                route: '/portal/promotional-messages',
                iconPath: 'fa-solid fa-bullhorn',
                section: 'Overview',
                exact: true,
                can_view: true,
                can_add: true,
                can_edit: false,
                can_delete: false,
            }] : []),
            // Which vehicle alerts come to the customer's phone
            ...(isCustomer(role) ? [{
                id: 'alert-settings',
                label: 'Alert Settings',
                route: '/portal/alert-settings',
                iconPath: 'fa-solid fa-bell',
                section: 'Overview',
                exact: true,
                can_view: true,
                can_add: false,
                can_edit: true,
                can_delete: false,
            }] : []),
        ];
        // Masters that every company gets by role; they are listed inside System Setup
        const masterMenus = [
            // Where the ordered devices are sent
            ...(isWalletBuyer(role) ? [{
                id: 'shipping-address',
                label: 'Shipping Address',
                route: '/portal/shipping-address',
                iconPath: 'fa-solid fa-location-dot',
                exact: true,
                can_view: true,
                can_add: true,
                can_edit: true,
                can_delete: true,
            }] : []),
            // Price per device and plan, set only by the Manufacturer
            ...(canMakeDevicePlans(role) ? [{
                id: 'device-plans',
                label: 'Device Plan Master',
                route: '/portal/device-plans',
                iconPath: 'fa-solid fa-tags',
                exact: true,
                can_view: true,
                can_add: true,
                can_edit: true,
                can_delete: true,
            }] : []),
        ];
        const effective = isAdmin ? new Map() : await getEffectivePermissions(userId, roleId);

        const activeModules = await moduleModel.findAll({
            where: { is_deleted: false, status: true },
            attributes: ['id', 'name', 'url', 'icon'],
            order: [['name', 'ASC'], ['id', 'ASC']],
            raw: true,
        });
        const sidebarModules = activeModules.filter(isFixedSidebarModule);

        if (sidebarModules.length) {
            const sidebarModuleIds = sidebarModules.map((m) => m.id);
            const allSidebarMenus = await menuModel.findAll({
                where: { module_id: sidebarModuleIds, is_deleted: false, status: true },
                attributes: ['id', 'name', 'url', 'icon', 'module_id', 'parent_menu_id', 'display_order'],
                order: [['name', 'ASC'], ['id', 'ASC']],
                raw: true,
            });
            allSidebarMenus.sort(byDisplayOrder);
            const menusByModule = new Map();
            for (const menu of allSidebarMenus) {
                if (!menusByModule.has(menu.module_id)) menusByModule.set(menu.module_id, []);
                menusByModule.get(menu.module_id).push(menu);
            }

            for (const mod of sidebarModules) {
                const modMenus = (menusByModule.get(mod.id) ?? []).filter((m) => isAdmin || !isMenuClosedForRole(m, role));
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

        if (masterMenus.length) {
            const setup = defaultMenus.find((m) => sidebarModules.some(({ id }) => id === m.id));
            if (setup) setup.children.push(...masterMenus);
            else {
                // This role has no other System Setup page
                defaultMenus.push({
                    id: sidebarModules[0]?.id ?? 'system-setup',
                    label: sidebarModules[0]?.name ?? 'System Setup',
                    iconPath: sidebarModules[0]?.icon ?? 'fa-solid fa-database',
                    section: 'Overview',
                    can_view: true,
                    can_add: false,
                    can_edit: false,
                    can_delete: false,
                    children: masterMenus,
                });
            }
        }

        // Modules the manufacturer gave to this user, straight in the sidebar
        for (const { module, menus } of (await getInheritedModules(userId, role, effective)).values()) {
            menus.sort(byDisplayOrder);
            const { rootsByModule, toItem } = buildModuleMenuTree(menus.filter((m) => canShowDriverMenu(m, effective)), effective, false);
            defaultMenus.push({
                id: module.id,
                label: module.name,
                iconPath: module.icon ?? undefined,
                section: 'Modules',
                is_module: true,
                can_view: true,
                children: (rootsByModule.get(menus[0].module_id) ?? []).map(toItem),
            });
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

    const effective = isAdmin ? new Map() : await getEffectivePermissions(userId, roleId);
    let inherited = false;
    if (!isAdmin && !isSidebarModule) {
        const now = new Date();
        const payments = await userModulePaymentModel.findAll({
            where: { user_id: userId, module_id: moduleId, is_paid: true },
            attributes: ['expires_at'],
            raw: true,
        });
        const hasActivePayment = payments.some((p) => !p.expires_at || new Date(p.expires_at) > now);
        inherited = !hasActivePayment && (await getInheritedModules(userId, role, effective)).has(modules[0].id);
        if (!hasActivePayment && !inherited) {
            return { canSubscribe: canSubscribe(role), paymentRequired: true, module: modules[0], is_admin: false, menus: [], modules: [] };
        }
    }

    const moduleIds = modules.map((m) => m.id);

    const menus = moduleIds.length
        ? await menuModel.findAll({
            where: { is_deleted: false, status: true, module_id: moduleIds },
            attributes: ['id', 'name', 'url', 'icon', 'module_id', 'parent_menu_id', 'display_order'],
            order: [['name', 'ASC']],
            raw: true,
        })
        : [];

    // Fallback order (when display_order is not set), keyed by URL so renaming a module/menu never breaks it.
    const urlOrder = new Map([
        '/portal/inventory/upload', '/portal/inventory/devices', '/portal/inventory/stock',
        '/portal/inventory/backends', '/portal/inventory/product-types', '/portal/inventory/products',
        '/portal/inventory/device-makes', '/portal/inventory/device-models', '/portal/inventory/sim-profiles',
    ].map((url, index) => [url, index]));
    if (menus.some((m) => urlOrder.has(m.url))) {
        menus.sort((a, b) => (urlOrder.get(a.url) ?? urlOrder.size) - (urlOrder.get(b.url) ?? urlOrder.size));
    }

    menus.sort(byDisplayOrder);
    const hasExplicitModulePerms = !isAdmin && menus.some((m) => effective.has(m.id));
    const grantFullAccess = isAdmin || (!isSidebarModule && !inherited && !hasExplicitModulePerms);

    const requireExplicitEditAndDelete = !isAdmin && needsExplicitEdit(menus);
    const visibleMenus = isAdmin ? menus : menus.filter((m) => !isMenuClosedForRole(m, role) && canShowDriverMenu(m, effective));
    const { rootsByModule, toItem } = buildModuleMenuTree(visibleMenus, effective, grantFullAccess, requireExplicitEditAndDelete);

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
        let moduleId = req.query.module_id || req.params.module_id || null;
        if (moduleId && !isUuid(moduleId)) {
            return ResponseService.badRequest(res, 'Valid module id is required');
        }
        // ?route=/portal/... resolves the module from the page URL, so the frontend never depends on module names.
        const route = typeof req.query.route === 'string' ? req.query.route.split(/[?#]/)[0] : '';
        if (!moduleId && route) {
            const menu = await menuModel.findOne({
                where: { url: route, status: true, is_deleted: false },
                include: [{
                    model: moduleModel, as: 'module', attributes: [], required: true,
                    where: { status: true, is_deleted: false },
                }],
                attributes: ['module_id'],
                raw: true,
            });
            if (!menu) return ResponseService.notFound(res, 'Menu not found');
            moduleId = menu.module_id;
        }
        const result = await buildUserMenus(req.userId, req.roleId, moduleId);
        if (!result) return ResponseService.notFound(res, 'Role not found');
        if (result.notFound) return ResponseService.notFound(res, 'Module not found');
        if (result.paymentRequired) {
            return ResponseService.forbidden(res, result.canSubscribe
                ? 'Please complete the payment to use this module'
                : 'This module has not been given to you');
        }
        return ResponseService.success(res, 'Success', result);
    } catch (error) {
        console.error('MyMenus error:', error);
        return ResponseService.error(res, error.message);
    }
};

export { MyMenus };