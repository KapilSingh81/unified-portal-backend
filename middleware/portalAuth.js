import { menuModel, userModel } from "../models/index.js";
import { userModulePaymentModel } from "../models/paymentModel.js";
import { getActor, getSubtreeIds } from "../utils/helper.js";
import { getEffectivePermissions, ADMIN_ROLES } from "../utils/permission.js";
import { getClosedModuleCheck } from "../utils/moduleAccess.js";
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

/** Standard authenticated + company/user actor middleware chain. */
export const portalAuth = [Auth, attachUserContext];
