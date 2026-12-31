import { Op } from "sequelize";
import ResponseService from "../utils/httpService.js";
import { findPage, readPaging } from "../utils/listPaging.js";
import { isNonEmpty } from "../utils/validate.js";
import { menuModel, moduleModel } from "../models/index.js";

const isValidDisplayOrder = (value) => value == null || (Number.isInteger(value) && value >= 0 && value <= 2147483647);

const Create = async (req, res) => {
    try {
        const { module_id, parent_menu_id, name, url, icon, status, display_order } = req.body;
        if (!isValidDisplayOrder(display_order)) return ResponseService.badRequest(res, "Menu Order must be a whole number from 0 to 2147483647");
        if (!(module_id)) return ResponseService.badRequest(res, 'Valid module id is required');
        if (!isNonEmpty(name)) return ResponseService.badRequest(res, 'Menu name is required');

        const module = await moduleModel.findOne({ where: { id: module_id, is_deleted: false } });
        if (!module) return ResponseService.notFound(res, 'Module not found');

        const exists = await menuModel.findOne({
            where: { module_id, name: name.trim(), is_deleted: false },
        });
        if (exists) return ResponseService.badRequest(res, 'Menu already exist');

        const menu = await menuModel.create({
            module_id,
            parent_menu_id: parent_menu_id || null,
            name: name.trim(),
            url: url?.trim() || null,
            status: status ?? true,
            icon: icon || null,
            display_order: display_order ?? null,
        });
        return ResponseService.created(res, menu, 'Menu created successfully');
    } catch (error) {
        return ResponseService.error(res, error.message);
    }
};

/** Only menus of active modules: the same modules as in the module dropdown. */
const List = async (req, res) => {
    try {
        const { module_id } = req.query;
        const where = { is_deleted: false };
        if (module_id) {
            if (!(module_id)) return ResponseService.badRequest(res, 'Invalid module id');
            where.module_id = module_id;
        }
        const menus = await findPage(menuModel, {
            where,
            include: [{
                model: moduleModel, as: 'module', attributes: ['id', 'name'], required: true,
                where: { is_deleted: false, status: true },
            }],
            order: [['name', 'ASC'], ['id', 'ASC']],
        }, readPaging(req.query), ['name', 'url', '$module.name$']);
        return ResponseService.success(res, 'Success', menus);
    } catch (error) {
        return ResponseService.error(res, error.message);
    }
};

const update = async (req, res) => {
    try {
        const { id } = req.params;
        if (!(id)) return ResponseService.badRequest(res, 'Valid menu id is required');

        const menu = await menuModel.findOne({ where: { id, is_deleted: false } });
        if (!menu) return ResponseService.notFound(res, 'Menu not found');

        const { name, url, icon, status, parent_menu_id, display_order } = req.body;
        if (!isValidDisplayOrder(display_order)) return ResponseService.badRequest(res, "Menu Order must be a whole number from 0 to 2147483647");
        if (!isNonEmpty(name)) return ResponseService.badRequest(res, 'Menu name is required');

        const duplicate = await menuModel.findOne({
            where: { module_id: menu.module_id, name: name.trim(), is_deleted: false, id: { [Op.ne]: id } },
        });
        if (duplicate) return ResponseService.badRequest(res, 'Menu name already exist');

        await menu.update({
            name: name.trim(),
            parent_menu_id: parent_menu_id !== undefined ? (parent_menu_id || null) : menu.parent_menu_id,
            url: url !== undefined ? (url?.trim() || null) : menu.url,
            status: status ?? menu.status,
            display_order: display_order === undefined ? menu.display_order : display_order,
            icon: icon !== undefined ? (icon|| null) : menu.icon,
        });
        return ResponseService.success(res, 'Menu updated successfully', menu);
    } catch (error) {
        return ResponseService.error(res, error.message);
    }
};

const deleteMenu = async (req, res) => {
    try {
        const { id } = req.params;
        if (!(id)) return ResponseService.badRequest(res, 'Valid menu id is required');

        const menu = await menuModel.findOne({ where: { id, is_deleted: false } });
        if (!menu) return ResponseService.notFound(res, 'Menu not found');

        await menu.update({ is_deleted: true });
        return ResponseService.success(res, 'Menu deleted successfully');
    } catch (error) {
        return ResponseService.error(res, error.message);
    }
};

export { Create, List, update, deleteMenu }; 