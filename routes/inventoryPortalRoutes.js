import express from "express";
import { QueryTypes } from "sequelize";
import Auth from "../middleware/auth.js";
import { sequelize } from "../config/db.config.js";
import { userModel } from "../models/userModel.js";
import { roleModel } from "../models/roleModel.js";
import { moduleModel } from "../models/moudleModel.js";
import { menuModel } from "../models/menuMasterModel.js";
import { userModulePaymentModel } from "../models/paymentModel.js";
import { ADMIN_ROLES, getEffectivePermissions } from "../utils/permission.js";

const views = {
    devices: {
        name: "Devices", columns: ["Device ID", "UID", "IMEI", "ICCID", "Stage"],
        query: `SELECT TOP (200) d.device_id AS [Device ID], d.uid AS UID, d.imei AS IMEI,
                d.iccid AS ICCID, d.device_stage AS Stage
            FROM dbo.vahan_device_master d
            WHERE d.is_deleted = 0 AND (@admin = 1 OR EXISTS (
                SELECT 1 FROM dbo.EmployeeMaster e WHERE e.CentralUserId = @userId
                AND e.EmpId IN (d.fk_manufacture_id, d.fk_distributor_id, d.fk_dealer_id)
            ))
            ORDER BY d.device_id DESC`,
    },
    stock: {
        name: "Inventory", columns: ["Device ID", "UID", "IMEI", "ICCID", "Stage"],
        query: `SELECT TOP (200) d.device_id AS [Device ID], d.uid AS UID, d.imei AS IMEI,
                d.iccid AS ICCID, d.device_stage AS Stage
            FROM dbo.vahan_device_master d
            WHERE d.is_deleted = 0 AND (@admin = 1 OR EXISTS (
                SELECT 1 FROM dbo.vahan_cust_device_master a
                JOIN dbo.EmployeeMaster e ON e.EmpId = a.fk_assigned_to_user_id
                WHERE a.fk_device_id = d.device_id AND a.is_active = 1 AND e.CentralUserId = @userId
            ))
            ORDER BY d.device_id DESC`,
    },
    backends: {
        name: "Backend Master", columns: ["ID", "Backend"],
        query: "SELECT TOP (200) BackendId AS ID, BackendName AS Backend FROM dbo.Backend_Master WHERE IsDeleted = 0 ORDER BY BackendName",
    },
    "device-makes": {
        name: "Device Make Master", columns: ["ID", "Device Make"],
        query: "SELECT TOP (200) pk_device_make_id AS ID, device_make_name AS [Device Make] FROM dbo.master_device_make WHERE is_deleted = 0 ORDER BY device_make_name",
    },
    "product-types": {
        name: "Product Type Master", columns: ["ID", "Product Type"],
        query: "SELECT TOP (200) pk_device_category_id AS ID, device_category_name AS [Product Type] FROM dbo.store_device_category WHERE IsDeleted = 0 ORDER BY device_category_name",
    },
};

const viewsByPath = new Map(Object.entries(views).map(([page, view]) => [`/portal/inventory/${page}`, view]));
const router = express.Router();
router.get("/:page", Auth, async (req, res) => {
    const route = `/portal/inventory/${req.params.page}`;
    const view = viewsByPath.get(route);
    if (!view) return res.status(404).json({ message: "Inventory page was not found." });

    try {
        const user = await userModel.findOne({
            where: { id: req.userId, role_id: req.roleId, company_id: req.companyId, status: true, is_deleted: false },
            raw: true,
        });
        if (!user) return res.status(403).json({ message: "This account cannot access Inventory." });
        const [role, module] = await Promise.all([
            roleModel.findOne({ where: { id: user.role_id, is_deleted: false }, raw: true }),
            moduleModel.findOne({ where: { name: "Inventory Section", url: "/portal/inventory/devices", status: true, is_deleted: false }, raw: true }),
        ]);
        if (!role || !module) return res.status(403).json({ message: "Inventory access is unavailable." });

        const admin = ADMIN_ROLES.includes(role.name.trim().toLowerCase());
        if (!admin) {
            const payments = await userModulePaymentModel.findAll({
                where: { user_id: user.id, module_id: module.id, is_paid: true }, raw: true,
            });
            const now = Date.now();
            if (!payments.some((p) => (!p.starts_at || new Date(p.starts_at) <= now) &&
                (!p.expires_at || new Date(p.expires_at) > now))) {
                return res.status(403).json({ message: "An active Inventory entitlement is required." });
            }
        }

        const [menus, permissions] = await Promise.all([
            menuModel.findAll({ where: { module_id: module.id, status: true, is_deleted: false }, order: [["name", "ASC"]], raw: true }),
            admin ? new Map() : getEffectivePermissions(user.id, user.role_id),
        ]);
        const children = menus
            .filter((menu) => viewsByPath.has(menu.url) && (admin || permissions.get(menu.id)?.can_view))
            .map((menu) => ({ id: menu.id, label: menu.name, route: menu.url, iconPath: menu.icon }));
        if (!children.some((menu) => menu.route === route)) {
            return res.status(403).json({ message: "You do not have access to this Inventory menu." });
        }

        const query = view.query.replaceAll("@admin", "$admin").replaceAll("@userId", "$userId");
        const bind = view.columns.includes("Device ID") ? { admin: Number(admin), userId: user.id } : undefined;
        const rows = await sequelize.query(query, { bind, type: QueryTypes.SELECT });
        return res.json({ success: true, data: {
            menu: { id: module.id, label: module.name, iconPath: module.icon, children },
            title: view.name, columns: view.columns, rows,
        }});
    } catch (error) {
        console.error("Inventory read failed:", error.name);
        return res.status(500).json({ message: "Could not load Inventory data." });
    }
});

export default router;
