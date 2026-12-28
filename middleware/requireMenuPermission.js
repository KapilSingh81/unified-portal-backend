import { menuModel, moduleModel } from "../models/index.js";
import { getEffectivePermissions } from "../utils/permission.js";
import { getClosedModuleCheck } from "../utils/moduleAccess.js";
import ResponseService from "../utils/httpService.js";

export const requireMenuPermission = (routes, flag = "can_view") => async (req, res, next) => {
  try {
    const menus = await menuModel.findAll({
      where: { url: routes, status: true, is_deleted: false },
      include: [{
        model: moduleModel, as: "module", attributes: [], required: true,
        where: { status: true, is_deleted: false },
      }],
      attributes: ["id", "module_id"], raw: true,
    });
    if (!menus.length) return ResponseService.forbidden(res, "Menu is unavailable");
    if (req.actor.isAdmin) return next();
    const permissions = await getEffectivePermissions(req.actor.userId, req.actor.user.role_id);
    const isClosed = await getClosedModuleCheck(req.actor.userId, req.actor.user.role, permissions);
    if (!menus.some(({ id, module_id }) => !isClosed(module_id) && permissions.get(id)?.can_view && permissions.get(id)?.[flag])) {
      return ResponseService.forbidden(res, "Menu permission required");
    }
    return next();
  } catch (error) {
    return ResponseService.error(res, error.message);
  }
};
