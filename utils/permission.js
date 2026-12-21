import { rolePermissionMappingModel } from "../models/index.js";
import { userPermissionMappingModel } from "../models/userPermissionModel.js";
import crypto from "crypto";

// Driver contact and licence data require an explicit grant even in default-access modules.
export const DRIVER_MENU = '/portal/inventory/driver-master';
export const canShowDriverMenu = (menu, permissions) =>
    menu.url !== DRIVER_MENU || permissions.get(menu.id)?.can_view === true;

export const FLAGS = ['can_view', 'can_add', 'can_edit', 'can_delete'];

export const getEffectivePermissions = async (userId, roleId) => {
    const [rolePerms, userPerms] = await Promise.all([
        rolePermissionMappingModel.findAll({ where: { role_id: roleId }, attributes: ['menu_id', ...FLAGS], raw: true }),
        userPermissionMappingModel.findAll({ where: { user_id: userId, role_id: roleId }, attributes: ['menu_id', ...FLAGS], raw: true }),
    ]);

    const result = new Map();
    for (const p of rolePerms) result.set(p.menu_id, { ...p, source: 'role' });
    for (const p of userPerms) result.set(p.menu_id, { ...p, source: 'user' });
    return result;
};


export const hashToken = (token) => crypto.createHash("sha256").update(token).digest("hex");

export const ADMIN_ROLES = ['admin', 'super admin', 'superadmin'];
