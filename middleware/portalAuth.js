import { menuModel, userModel } from "../models/index.js";
import { userModulePaymentModel } from "../models/paymentModel.js";
import { getActor, getSubtreeIds } from "../utils/helper.js";
import { getEffectivePermissions, ADMIN_ROLES } from "../utils/permission.js";
import { getClosedModuleCheck } from "../utils/moduleAccess.js";
import { getFitmentOwnerId, getOwnerId, isViewOnlyInModules } from "../utils/userType.js";
import { requireMenuPermission } from "./requireMenuPermission.js";
import ResponseService from "../utils/httpService.js";
import Auth from "./auth.js";

/**
 * Resolves the authenticated user context from JWT (`req.userId`, `req.companyId`, `req.roleId`)
 * using the unified `user_master` + `role_master` + `company_master` flow and attaches `req.actor`.
 */
export const attachUserContext = async (req, res, next) => {
  try {
    if (!req.userId) {
      return ResponseService.unauthorized(res, "Unauthorized - Missing user context");
    }

    const actor = await getActor(req.userId);
    if (!actor) {
      return ResponseService.unauthorized(res, "User not found or inactive");
    }

    const roleNameLower = (actor.user.role?.name || "").trim().toLowerCase();
    const isAdmin = actor.isAdmin || ADMIN_ROLES.includes(roleNameLower);

    req.actor = {
      userId: actor.user.id,
      ownerId: isAdmin ? actor.user.id : await getOwnerId(actor.user), // Staff: its Manufacturer
      fitmentOwnerId: isAdmin ? actor.user.id : await getFitmentOwnerId(actor.user), // Technician: its Manufacturer
      companyId: req.companyId || actor.user.company_id,
      roleId: req.roleId || actor.user.role_id,
      roleName: actor.user.role?.name || "",
      parentId: actor.user.parentId || null,
      isSubchildCreate: Boolean(actor.user.is_subchild_create),
      isAdmin,
      isSuperAdmin: roleNameLower === "super admin" || roleNameLower === "superadmin",
      user: actor.user,
    };

    next();
  } catch (error) {
    console.error("attachUserContext error:", error);
    return ResponseService.error(res, error.message);
  }
};

/** True for Staff that works for its Manufacturer. */
export const worksForOwner = (actor) => actor.ownerId !== actor.userId;

/** The actor with the user scope of the Manufacturer it works for. Only for scope checks: records keep the real userId. */
export const asOwner = (actor) => ({ ...actor, userId: actor.ownerId });

/** The same for fitment: the user scope of the Manufacturer a Technician works for. */
export const asFitmentOwner = (actor) => ({ ...actor, userId: actor.fitmentOwnerId });

/** The fitment form lists a customer's vehicles: a Technician needs the Fitment permission to see them. */
export const requireFitmentForCustomer = (req, res, next) => {
  const { userId, fitmentOwnerId } = req.actor;
  const own = String(req.query.user_id ?? "").toLowerCase() === String(userId).toLowerCase();
  return fitmentOwnerId === userId || own ? next() : requireMenuPermission(["/portal/fitment/records"])(req, res, next);
};

/** Staff reaches its Manufacturer's data only with the menu permission; other users keep the route's own rules. */
export const requireStaffPermission = (urls, flag = "can_view") => {
  const check = requireMenuPermission(urls, flag);
  return (req, res, next) => (worksForOwner(req.actor) ? check(req, res, next) : next());
};

/**
 * Resolves the list of user IDs accessible to the acting user under company + subtree rules.
 * Admins see all users in `targetCompanyId` (or their own company); non-admins see self + subtree.
 */
export const resolveAccessibleUserIds = async (actor, requestedUserId = null, targetCompanyId = null) => {
  const companyId = targetCompanyId && actor.isSuperAdmin ? targetCompanyId : actor.companyId;
  if (actor.isAdmin) {
    if (requestedUserId) return [requestedUserId];
    const companyUsers = await userModel.findAll({
      where: { company_id: companyId, is_deleted: false },
      attributes: ["id"],
      raw: true,
    });
    return companyUsers.map((u) => u.id);
  }

  const subtree = await getSubtreeIds(actor.userId);
  const allowed = [actor.userId, ...subtree.map((id) => String(id))];
  if (requestedUserId) {
    const match = allowed.find((id) => String(id).toLowerCase() === String(requestedUserId).toLowerCase());
    return match ? [match] : null;
  }
  return allowed;
};

/**
 * Checks Unified RBAC permissions (`menu_master` + `role_permission_mapping` + `user_permission_mapping`).
 * Admin roles bypass; non-admin users must hold the requested flag for a matching menu when configured.
 */
export const checkMenuAccess = (menuNamesOrUrls = [], flag = "can_view") => {
  const targets = (Array.isArray(menuNamesOrUrls) ? menuNamesOrUrls : [menuNamesOrUrls]).map((t) =>
    String(t).toLowerCase()
  );

  return async (req, res, next) => {
    try {
      if (req.actor?.isAdmin) return next();
      if (!targets.length) return next();

      const menus = await menuModel.findAll({
        where: { is_deleted: false, status: true },
        attributes: ["id", "module_id", "name", "url"],
        raw: true,
      });

      const matched = menus.filter(
        (m) =>
          (m.name && targets.includes(m.name.toLowerCase())) ||
          (m.url && targets.includes(m.url.toLowerCase()))
      );

      if (!matched.length) return next();

      const perms = await getEffectivePermissions(req.userId, req.roleId);
      // A permission counts only while the module itself is open for this user
      const isClosed = await getClosedModuleCheck(req.userId, req.actor?.user?.role, perms);
      let allowed = matched.some((m) => !isClosed(m.module_id) && perms.get(m.id)?.[flag] === true);
      if (!allowed) {
        const now = new Date();
        const moduleIds = [...new Set(matched.map((m) => m.module_id).filter(Boolean))];
        if (moduleIds.length) {
          const paidRows = await userModulePaymentModel.findAll({
            where: { user_id: req.userId, module_id: moduleIds, is_paid: true },
            attributes: ["module_id", "expires_at"],
            raw: true,
          });
          const paidModuleIds = new Set(
            paidRows
              .filter((p) => !p.expires_at || new Date(p.expires_at) > now)
              .map((p) => p.module_id)
          );
          allowed = matched.some((m) => paidModuleIds.has(m.module_id) && !perms.has(m.id));
        }
      }
      if (!allowed) {
        return ResponseService.forbidden(res, "You do not have permission to perform this action");
      }
      return next();
    } catch (error) {
      return ResponseService.error(res, error.message);
    }
  };
};

// Module APIs are /api/<Group>/<Action>. Many reads are POST and a few writes are GET, so the action name decides.
const READ_ACTION = /^(Get|Export|Check)|List$|Dashboard$|^DeviceSearch$|^SimInformationV\d$/i;
const WRITE_ACTION = /^(Add|Create|Update|Delete|Modify|SetDefault)/i;

/** False for a request that changes data. An unknown POST counts as a change. */
export const isReadRequest = (method, url) => {
  const [, group = "", action = ""] = url.split(/[?#]/)[0].split("/").filter(Boolean);
  if (["GET", "HEAD", "OPTIONS"].includes(method)) return !WRITE_ACTION.test(action);
  return method === "POST" && (/^Report$/i.test(group) || READ_ACTION.test(action));
};

/** A Manufacturer can open every module page but cannot add, change or delete anything there. */
export const blockViewOnlyWrites = (req, res, next) =>
  !req.actor.isAdmin && isViewOnlyInModules(req.actor.user.role) && !isReadRequest(req.method, req.originalUrl)
    ? ResponseService.forbidden(res, "Manufacturer can only view module data. Your staff can add or change it.")
    : next();

/** Standard authenticated + company/user actor middleware chain. */
export const portalAuth = [Auth, attachUserContext, blockViewOnlyWrites];
