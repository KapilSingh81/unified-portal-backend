import { getDataStarts } from "../utils/activationStart.js";
import { literal, Op } from "sequelize";
import { companyModel } from "../models/companyModel.js";
import { customerDeviceModel } from "../models/customerDeviceModel.js";
import { moduleModel } from "../models/moudleModel.js";
import { roleModel } from "../models/roleModel.js";
import { userModel } from "../models/userModel.js";
import ResponseService from "../utils/httpService.js";
import { fillVehicleNames } from "../utils/vehicleName.js";
import { isUuid } from "../utils/validate.js";
import { parseDateTime, getActor, getSubtreeIds, USER_ROLE, withRoleName } from "../utils/helper.js";
import { canManageRole, getFitmentOwnerId, getOwnerId, hasOwnTeam, isExternalRole, isInternalStaffRole, canSubscribe, roleCategoryOf, roleIdsWhere, seesAllRoles } from "../utils/userType.js";
import { ADMIN_ROLES } from "../utils/permission.js";
import { tableEventDataLogModel } from "../models/tableEventDataLogModel.js";

export const companyDDList = async (req, res) => {
    try {
        const actor = await getActor(req.userId);
        if (!actor) return ResponseService.notFound(res, 'User not found');
        // Non-admin works only inside the own company
        const where = { is_deleted: false };
        if (!seesAllRoles(actor)) where.id = actor.user.company_id;
        const companyData = await companyModel.findAll({
            where,
            order: [['id', 'DESC']],
            attributes: ['id', 'name']
        });
        return ResponseService.success(res, 'success', companyData)

    } catch (error) {
        console.error(error.message);
        return ResponseService.error(res, error.message);

    }
};

export const roleDDList = async (req, res) => {
    try {
        const { company_id } = req.params;
        if (!company_id) {
            return ResponseService.badRequest(res, 'Valid company id is required');
        }

        const actor = await getActor(req.userId);
        if (!actor) return ResponseService.notFound(res, 'User not found');
        const roles = await roleModel.findAll({
            where: { company_id, is_deleted: false, status: true },
            order: [['rolename', 'ASC'], ['name', 'ASC']],
            attributes: ['id', 'company_id', 'name', 'rolename', 'user_category'],
        });
        const data = roles.filter((role) => canManageRole(actor, role))
            .map((role) => ({ ...role.toJSON(), user_category: roleCategoryOf(role) }));
        return ResponseService.success(res, 'Success', data);
    } catch (error) {
        console.error(error.message);
        return ResponseService.error(res, error.message);
    }
};

/** Every active module of Module Master, the fixed System Setup included (the dashboard leaves it out). */
export const moduleDDList = async (req, res) => {
    try {
        const modules = await moduleModel.findAll({
            where: { is_deleted: false, status: true },
            order: [['name', 'ASC']],
            attributes: ['id', 'name'],
        });
        return ResponseService.success(res, 'Success', modules);
    } catch (error) {
        console.error(error.message);
        return ResponseService.error(res, error.message);
    }
};

/** Extra user filter for the dropdowns of the modules: a Manufacturer picks only from its internal Staff. */
const moduleUserFilter = async (userId) => {
    const actor = await getActor(userId);
    if (!actor || actor.isAdmin || !canSubscribe(actor.user.role)) return {};
    return { role_id: { [Op.in]: await roleIdsWhere(actor.user.company_id, isInternalStaffRole) } };
};

/**
 * Resellers and customers of a firm with its own team (hasOwnTeam), for itself and for the user that works for it; the usual module filter for everyone else.
 * ownerIdOf: getOwnerId (Staff: stock, vehicle, driver) or getFitmentOwnerId (Technician: fitment).
 */
const workUserFilter = async (userId, ownerIdOf) => {
    const actor = await getActor(userId);
    const ownerId = actor && !actor.isAdmin ? await ownerIdOf(actor.user) : userId;
    if (!actor || (ownerId === actor.user.id && (actor.isAdmin || !hasOwnTeam(actor.user)))) return moduleUserFilter(userId);
    return { parentId: ownerId, role_id: { [Op.in]: await roleIdsWhere(actor.user.company_id, isExternalRole) } };
};

const ddFilter = (scope, userId) => {
    if (scope === 'all') return {};
    if (scope === 'work') return workUserFilter(userId, getOwnerId);
    if (scope === 'fitment') return workUserFilter(userId, getFitmentOwnerId);
    return moduleUserFilter(userId);
};

export const userDDList = async (req, res) => {
    try {
        const { company_id } = req.params;
        if (!isUuid(company_id)) {
            return ResponseService.badRequest(res, 'Valid company id is required');
        }

        if (req.companyId && req.companyId !== company_id) {
            return res.status(403).json({ success: false, message: 'Access denied', errors: 403 });
        }

        // Everyone, admins included, sees only their direct child users; a child's own sub-users show when that child logs in.
        // Top admins can be their own parent (id = parentId), so the logged-in user is excluded.
        // Empty list => the logged-in user has no children; the UI hides the dropdown and sends the login id.
        const where = {
            company_id, is_deleted: false, status: true,
            parentId: req.userId,
            id: { [Op.ne]: req.userId },
            // scope=all: User Wise Permission, where a Manufacturer works with all the users it created
            ...(await ddFilter(req.query.scope, req.userId)),
        };

        const users = await userModel.findAll({
            where,
            attributes: ['id', 'user_name', 'role_id', 'first_name', 'last_name'],
            order: [['first_name', 'ASC'], ['last_name', 'ASC'], ['user_name', 'ASC']],
            include: [USER_ROLE],
            raw: true,
            nest: true,
        });

        const data = withRoleName(users).map(({ first_name, last_name, user_name, ...u }) => ({
            ...u,
            name: [first_name, last_name].filter(Boolean).join(' ') || user_name,
        }));
        return ResponseService.success(res, 'Success', data);
    } catch (error) {
        const dbMessages = error.original?.errors?.map((e) => e.message);
        console.error('userDDList error:', dbMessages ?? error.message);
        return ResponseService.error(res, dbMessages?.join(' | ') ?? error.message);
    }
};

export const customerDeviceDDLList = async (req, res) => {
    try {
        const { userId, roleId } = req;
        const role = await roleModel.findOne({
            where: { id: roleId, is_deleted: false },
            attributes: ['name'],
            raw: true,
        });
        const isAdmin = ADMIN_ROLES.includes((role?.name || '').trim().toLowerCase());
        const requestedUserId = req.query.user_id;

        let targetUserId;
        if (isAdmin) {
            targetUserId = requestedUserId;
            if (!targetUserId) {
                return ResponseService.success(res, 'Success', []);
            }
        } else {
            // Non-admin: sirf apni ya apne neeche ke users ki vehicles
            targetUserId = requestedUserId || userId;
            if (String(targetUserId).toLowerCase() !== String(userId).toLowerCase()) {
                const subtreeIds = await getSubtreeIds(userId);
                if (!subtreeIds.some((id) => String(id).toLowerCase() === String(targetUserId).toLowerCase())) {
                    return res.status(403).json({ success: false, message: 'Access denied', errors: 403 });
                }
            }
        }
        const devices = await customerDeviceModel.findAll({
            attributes: ['id', 'vehicle_no'],
            where: { CentralUserId: targetUserId },
            order: [['id', 'ASC']],
            raw: true,
        });

        return ResponseService.success(res, 'Success', await fillVehicleNames(devices));
    } catch (error) {
        const dbMessages = error.original?.errors?.map((e) => e.message);
        console.error('customerDeviceDDLList error:', dbMessages ?? error.message);
        return ResponseService.error(res, dbMessages?.join(' | ') ?? error.message);
    }
};

export const parentDDLList = async (req, res) => {
    try {
        const { company_id } = req.query;
        const childWhere = { is_deleted: false, parentId: { [Op.ne]: null } };
        if (company_id) {
            if (!isUuid(company_id)) return ResponseService.badRequest(res, 'Invalid company id');
            childWhere.company_id = company_id;
        }

        const rows = await userModel.findAll({
            where: childWhere,
            attributes: ['parentId'],
            group: ['parentId'],
            raw: true,
        });
        const parentIds = rows.map((r) => r.parentId);

        if (!parentIds.length) return ResponseService.success(res, 'Success', []);

        const parents = await userModel.findAll({
            where: { id: { [Op.in]: parentIds }, is_deleted: false },
            attributes: ['id', 'first_name', 'last_name', 'user_name'],
            order: [['first_name', 'ASC'], ['user_name', 'ASC']],
            include: [USER_ROLE],
            raw: true,
            nest: true,
        });

        const data = withRoleName(parents).map((p) => ({
            id: p.id,
            name: [p.first_name, p.last_name].filter(Boolean).join(' ') || p.user_name,
            user_name: p.user_name,
            role_name: p.role_name,
        }));
        return ResponseService.success(res, 'Success', data);
    } catch (error) {
        return ResponseService.error(res, error.message);
    }
};

// Direct sub-users of the logged-in user (customer). Empty => user has no one under them.
export const childDDLList = async (req, res) => {
    try {
        const children = await userModel.findAll({
            where: { parentId: req.userId, is_deleted: false, status: true, ...(await moduleUserFilter(req.userId)) },
            attributes: ['id', 'first_name', 'last_name', 'user_name'],
            order: [['first_name', 'ASC'], ['user_name', 'ASC']],
            include: [USER_ROLE],
            raw: true,
            nest: true,
        });

        const data = withRoleName(children).map((c) => ({
            id: c.id,
            name: [c.first_name, c.last_name].filter(Boolean).join(' ') || c.user_name,
            user_name: c.user_name,
            role_name: c.role_name,
        }));
        return ResponseService.success(res, 'Success', data);
    } catch (error) {
        return ResponseService.error(res, error.message);
    }
};

export const parseCommon = (body) => {
    const { userId, fromDate, toDate, timeDuration } = body;

    if (!userId) return { error: ["userId is required", 400] };
    if (!fromDate || !toDate) {
        return { error: ["fromDate and toDate are required", 400] };
    }

    const fromStr = parseDateTime(fromDate, false);
    const toStr = parseDateTime(toDate, true);
    if (!fromStr || !toStr) {
        return { error: ["Date format must be YYYY-MM-DD or YYYY-MM-DD HH:mm", 400] };
    }
    if (fromStr > toStr) return { error: ["Invalid date range", 400] };

    const minMinutes =
        timeDuration === undefined || timeDuration === null || timeDuration === ""
            ? 0
            : Number(timeDuration);
    if (!Number.isFinite(minMinutes) || minMinutes < 0) {
        return { error: ["Invalid timeDuration", 400] };
    }

    return { userId, fromStr, toStr, minMinutes, minSeconds: minMinutes * 60 };
};

// ---- Parse deviceId (array / "1,2" / single) ----
export const parseDeviceIds = (deviceId) => {
    const raw = Array.isArray(deviceId)
        ? deviceId
        : deviceId !== undefined && deviceId !== null && deviceId !== ""
            ? String(deviceId).split(",")
            : [];

    const ids = [...new Set(raw.map((id) => Number(String(id).trim())))];
    if (ids.some((id) => !Number.isInteger(id) || id <= 0)) return null;
    return ids;
};

// ---- Fetch raw points since activation, grouped by device ----
export const fetchPointsByDevice = async (deviceIds, fromStr, toStr, withLocation) => {
    const rows = await tableEventDataLogModel.findAll({
        attributes: [
            "fk_device_id",
            "latitude",
            "longitude",
            ...(withLocation ? ["location"] : []),
            "speed",
            "di1",
            [literal("CONVERT(varchar(19), time_stamp, 120)"), "time"],
        ],
        where: {
            fk_device_id: { [Op.in]: deviceIds },
            time_stamp: {
                [Op.gte]: literal(`CONVERT(datetime, '${fromStr}.000', 121)`),
                [Op.lte]: literal(`CONVERT(datetime, '${toStr}.997', 121)`),
            },
        },
        order: [
            ["fk_device_id", "ASC"],
            ["time_stamp", "ASC"],
        ],
        raw: true,
    });

    const startOf = await getDataStarts(deviceIds);
    const byDevice = {};
    for (const r of rows) {
        if (r.time < startOf(r.fk_device_id)) continue; // before the device was activated
        (byDevice[Number(r.fk_device_id)] ??= []).push(r);
    }
    return byDevice;
};