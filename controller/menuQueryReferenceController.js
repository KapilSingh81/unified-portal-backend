import { readFileSync } from "node:fs";
import { userModel } from "../models/index.js";
import ResponseService from "../utils/httpService.js";
import { isUuid } from "../utils/validate.js";
import { USER_ROLE, withRoleName } from "../utils/helper.js";

const catalog = JSON.parse(readFileSync(new URL("../reference/menu-queries.json", import.meta.url), "utf8"));

const userAttributes = ["id", "user_name", "first_name", "last_name", "company_id", "role_id"];
const activeUsers = (actor) => ({
    is_deleted: false,
    status: true,
    ...(actor.isSuperAdmin ? {} : { company_id: actor.companyId }),
});

function buildScopedPreview(menu, scope, actor, user) {
    if (menu.id === 'all') {
        menu = {
            id: 'all', name: 'All menus',
            events: catalog.flatMap(item => item.events.map(event => ({
                ...event, title: item.name + ' / ' + event.title,
            }))),
        };
    }
    const viewerId = user?.id ?? actor.userId;
    return {
        ...menu, scope, user,
        parameters: {
            company_id: user?.company_id ?? actor.companyId,
            login_user_id: actor.userId,
            actor_id: viewerId,
            selected_user_id: user?.id ?? null,
            role_id: user?.role_id ?? actor.roleId,
            is_admin: user ? 0 : 1,
        },
    };
}

export async function listQueryMenus(req, res) {
    if (!req.actor?.isAdmin) return ResponseService.forbidden(res);
    res.set("Cache-Control", "no-store");
    try {
        const users = await userModel.findAll({
            where: activeUsers(req.actor),
            attributes: userAttributes,
            order: [["user_name", "ASC"], ["id", "ASC"]],
            include: [USER_ROLE],
            raw: true,
            nest: true,
        });
        const menus = catalog.map(({ id, name }) => ({ id, name }));
        return ResponseService.success(res, "Success", { menus, users: withRoleName(users) });
    } catch {
        return ResponseService.internal(res, "Could not load query reference options");
    }
}

export async function getMenuQueries(req, res) {
    if (!req.actor?.isAdmin) return ResponseService.forbidden(res);
    res.set("Cache-Control", "no-store");
    const menu = req.params.menuId === "all" ? { id: "all", name: "All menus" } : catalog.find(({ id }) => id === req.params.menuId);
    if (!menu) return ResponseService.notFound(res, "Menu reference not found");
    const { scope, user_id: userId } = req.query;
    if (scope === "admin") {
        return ResponseService.success(res, "Success", buildScopedPreview(menu, scope, req.actor));
    }
    if (scope !== "user") return ResponseService.badRequest(res, "Select Admin or User scope");
    if (typeof userId !== "string" || !isUuid(userId)) {
        return ResponseService.badRequest(res, "Select a valid user");
    }

    try {
        const user = await userModel.findOne({
            where: { ...activeUsers(req.actor), id: userId },
            attributes: userAttributes,
            raw: true,
        });
        if (!user) return ResponseService.notFound(res, "Selected user is inactive or unavailable");
        return ResponseService.success(res, "Success", buildScopedPreview(menu, scope, req.actor, user));
    } catch {
        return ResponseService.internal(res, "Could not load the selected user");
    }
}
