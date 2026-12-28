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
    // Driver Master uses company scope even for super admins.
    if (menu.id === "driver-master") {
        return { ...menu, scope, user, parameters: { company_id: user?.company_id ?? actor.companyId } };
    }
    const companyId = user?.company_id ?? (actor.isSuperAdmin ? null : actor.companyId);
    const companyFilter = (column) => companyId ? " AND " + column + "=@company_id" : "";
    const userFilter = (condition) => user ? " AND (" + condition + ")" : "";
    const deviceGrid = "SELECT d.* FROM dbo.portal_device_master d WHERE d.is_deleted=0" +
        companyFilter("d.company_id") + userFilter("d.user_id=@selected_user_id") + ";";
    const viewer = user ? "@selected_user_id" : "@login_user_id";
    const inventoryGrid = "SELECT d.* FROM dbo.portal_device_master d WHERE d.is_deleted=0 AND d.is_active=1" +
        companyFilter("d.company_id") + userFilter("d.user_id=@selected_user_id OR d.assigned_by_user_id=@selected_user_id") +
        "\n  AND (@tab='All' OR (@tab='Assigned' AND d.assigned_by_user_id IS NOT NULL AND (d.user_id IS NULL OR d.user_id<>" + viewer + "))" +
        "\n       OR (@tab='Available' AND (d.assigned_by_user_id IS NULL OR d.user_id=" + viewer + ")));";
    const fitmentGrid = "SELECT ar.*, d.imei, d.iccid, s.fk_status FROM dbo.device_activation_request ar" +
        "\nJOIN dbo.portal_device_master d ON d.device_id=ar.fk_device_id" +
        "\nJOIN dbo.device_activation_request_status s ON s.fk_ar_id=ar.id" +
        "\nWHERE d.is_deleted=0" + companyFilter("ar.company_id") +
        userFilter("ar.user_id=@selected_user_id OR d.user_id=@selected_user_id") + ";";
    const grids = {
        "upload-device": [{ title: "Load Grid", query: deviceGrid }],
        "devices-inventory": [{ title: "Load Devices Grid", query: deviceGrid }, { title: "Load Inventory Grid", query: inventoryGrid }],
        fitment: [{ title: "Load Grid", query: fitmentGrid }],
    }[menu.id];

    if (!grids) return { ...menu, scope, parameters: {}, user };
    return {
        ...menu,
        scope,
        user,
        parameters: {
            ...(companyId ? { company_id: companyId } : {}),
            ...(user ? { selected_user_id: user.id } : {}),
        },
        events: [...grids, ...menu.events.filter(({ title }) => !title.startsWith("Load"))],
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
    const menu = catalog.find(({ id }) => id === req.params.menuId);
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
