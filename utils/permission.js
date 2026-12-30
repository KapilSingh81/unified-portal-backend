import { Op } from "sequelize";
import { menuModel, roleModel, rolePermissionMappingModel } from "../models/index.js";
import { userModulePaymentModel } from "../models/paymentModel.js";
import { userPermissionMappingModel } from "../models/userPermissionModel.js";
import { canSubscribe } from "./userType.js";
import crypto from "crypto";

// Driver contact and licence data require an explicit grant even in default-access modules.
export const DRIVER_MENU = '/portal/inventory/driver-master';
export const canShowDriverMenu = (menu, permissions) =>
    menu.url !== DRIVER_MENU || permissions.get(menu.id)?.can_view === true;

export const FLAGS = ['can_view', 'can_add', 'can_edit', 'can_delete'];

/** Menus of the modules whose subscription this user has running. */
const getBoughtMenuIds = async (userId) => {
    const paid = await userModulePaymentModel.findAll({
        where: { user_id: userId, is_paid: true, expires_at: { [Op.or]: [null, { [Op.gt]: new Date() }] } },
        attributes: ['module_id'], raw: true,
    });
    if (!paid.length) return [];
    const menus = await menuModel.findAll({
        where: { module_id: paid.map((p) => p.module_id), is_deleted: false, status: true }, attributes: ['id'], raw: true,
    });
    return menus.map((m) => m.id);
};

/** Menu id -> flags. A Manufacturer has every right in the modules it bought, whatever its permission rows say. */
export const getEffectivePermissions = async (userId, roleId) => {
    const [rolePerms, userPerms, role] = await Promise.all([
        rolePermissionMappingModel.findAll({ where: { role_id: roleId }, attributes: ['menu_id', ...FLAGS], raw: true }),
        userPermissionMappingModel.findAll({ where: { user_id: userId, role_id: roleId }, attributes: ['menu_id', ...FLAGS], raw: true }),
        roleModel.findByPk(roleId, { attributes: ['name', 'rolename'], raw: true }),
    ]);

    const result = new Map();
    for (const p of rolePerms) result.set(p.menu_id, { ...p, source: 'role' });
    for (const p of userPerms) result.set(p.menu_id, { ...p, source: 'user' });
    if (canSubscribe(role)) {
        const all = Object.fromEntries(FLAGS.map((flag) => [flag, true]));
        for (const menu_id of await getBoughtMenuIds(userId)) result.set(menu_id, { menu_id, ...all, source: 'role' });
    }
    return result;
};


export const hashToken = (token) => crypto.createHash("sha256").update(token).digest("hex");

export const ADMIN_ROLES = ['admin', 'super admin', 'superadmin'];
