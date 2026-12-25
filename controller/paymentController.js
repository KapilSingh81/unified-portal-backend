import { QueryTypes } from "sequelize";
import { sequelize } from "../config/db.config.js";
import { companyModel } from "../models/companyModel.js";
import { menuModel } from "../models/menuMasterModel.js";
import { moduleModel } from "../models/moudleModel.js";
import { modulePlanModel } from "../models/modulePlanModel.js";
import { userModulePaymentModel } from "../models/paymentModel.js";
import { roleModel } from "../models/roleModel.js";
import { userModel } from "../models/userModel.js";
import { getSubtreeIds } from "../utils/helper.js";
import ResponseService from "../utils/httpService.js";
import { FLAGS, getEffectivePermissions, canShowDriverMenu } from "../utils/permission.js";
import { isFixedSidebarModule } from "./portelMenuContoller.js";

const ADMIN_ROLES = ['admin', 'super admin', 'superadmin'];

const safeQuery = async (sql, replacements = {}, fallback = []) => {
    try {
        return await sequelize.query(sql, { replacements, type: QueryTypes.SELECT });
    } catch (err) {
        console.warn('Dashboard safeQuery warning:', err?.message || err);
        return fallback;
    }
};

const safeScalar = async (sql, replacements = {}, fallback = 0) => {
    try {
        const rows = await sequelize.query(sql, { replacements, type: QueryTypes.SELECT });
        const row = rows?.[0];
        if (!row) return fallback;
        const firstVal = Object.values(row)[0];
        const num = Number(firstVal);
        return Number.isFinite(num) ? num : fallback;
    } catch (err) {
        console.warn('Dashboard safeScalar warning:', err?.message || err);
        return fallback;
    }
};

const buildLastSixMonths = (now = new Date()) => {
    const months = [];
    const fmt = new Intl.DateTimeFormat('en-US', { month: 'short' });
    for (let i = 5; i >= 0; i--) {
        const d = new Date(now.getFullYear(), now.getMonth() - i, 1);
        const yyyy = d.getFullYear();
        const mm = String(d.getMonth() + 1).padStart(2, '0');
        months.push({
            key: `${yyyy}-${mm}`,
            label: `${fmt.format(d)} '${String(yyyy).slice(-2)}`,
            module_amount: 0,
            billing_amount: 0,
            total_amount: 0,
            count: 0,
        });
    }
    return months;
};

const Dashboard = async (req, res) => {
    try {
        const userId = req.userId;
        const roleId = req.roleId;
        const now = new Date();

        const role = await roleModel.findOne({ where: { id: roleId, is_deleted: false }, raw: true });
        if (!role) return ResponseService.notFound(res, 'Role not found');
        const isAdmin = ADMIN_ROLES.includes(role.name.trim().toLowerCase());

        const allActiveModules = await moduleModel.findAll({
            where: { is_deleted: false, status: true },
            attributes: ['id', 'name', 'url', 'icon'],
            order: [['name', 'ASC']],
            raw: true,
        });
        const modules = allActiveModules.filter((m) => !isFixedSidebarModule(m));
        const moduleIds = modules.map((m) => m.id);

        const allMenus = moduleIds.length
            ? await menuModel.findAll({
                where: { is_deleted: false, status: true, module_id: moduleIds },
                attributes: ['id', 'module_id'],
                raw: true,
            })
            : [];

        const totalByModule = new Map();
        for (const m of allMenus) {
            totalByModule.set(m.module_id, (totalByModule.get(m.module_id) || 0) + 1);
        }

        const accessByModule = new Map();
        const paymentByModule = new Map();

        if (!isAdmin) {
            const effective = await getEffectivePermissions(userId, roleId);
            for (const m of allMenus) {
                const p = effective.get(m.id);
                if (p && FLAGS.some((f) => p[f])) {
                    accessByModule.set(m.module_id, (accessByModule.get(m.module_id) || 0) + 1);
                }
            }

            const payments = await userModulePaymentModel.findAll({
                where: { user_id: userId },
                attributes: ['module_id', 'is_paid', 'starts_at', 'expires_at'],
                raw: true,
            });

            for (const p of payments) {
                const expiresAt = p.expires_at ? new Date(p.expires_at) : null;
                const notExpired = !expiresAt || expiresAt > now;
                const paid = !!p.is_paid;

                const entry = {
                    active: paid && notExpired,
                    paid,
                    starts_at: p.starts_at ?? null,
                    expires_at: p.expires_at ?? null,
                };

                const prev = paymentByModule.get(p.module_id);
                if (
                    !prev ||
                    (entry.active && !prev.active) ||
                    (entry.active === prev.active &&
                        new Date(entry.expires_at || 0) > new Date(prev.expires_at || 0))
                ) {
                    paymentByModule.set(p.module_id, entry);
                }
            }
        }

        const data = modules.map((m) => {
            const total_menus = totalByModule.get(m.id) || 0;

            if (isAdmin) {
                return {
                    ...m,
                    menu_count: total_menus,
                    total_menus,
                    has_access: true,
                    is_payment: true,
                    expires_at: null,
                    state: 'ACCESS_GRANTED',
                    message: null,
                };
            }

            const pay = paymentByModule.get(m.id);
            const is_payment = pay?.active === true;
            const permMenuCount = accessByModule.get(m.id) || 0;

            if (is_payment) {
                return {
                    ...m,
                    menu_count: permMenuCount > 0 ? permMenuCount : total_menus,
                    total_menus,
                    has_access: true,
                    is_payment: true,
                    expires_at: pay.expires_at ?? null,
                    state: 'ACCESS_GRANTED',
                    message: null,
                };
            }

            // Any unpaid module goes straight to payment/plan selection on click
            return {
                ...m,
                menu_count: total_menus,
                total_menus,
                has_access: false,
                is_payment: false,
                expires_at: null,
                state: 'PAYMENT_PENDING',
                message: 'Click to choose a plan and unlock all menus of this module',
            };
        });

        const summary = {
            total_modules: data.length,
            accessible_modules: data.filter((d) => d.state === 'ACCESS_GRANTED').length,
            pending_payment_modules: data.filter((d) => d.state === 'PAYMENT_PENDING').length,
            accessible_menus: data
                .filter((d) => d.state === 'ACCESS_GRANTED')
                .reduce((sum, d) => sum + d.menu_count, 0),
        };

        return ResponseService.success(res, 'Success', { is_admin: isAdmin, summary, modules: data });
    } catch (error) {
        const dbMessages = error.original?.errors?.map((e) => e.message);
        console.error('Dashboard error:', dbMessages ?? error);
        return ResponseService.error(res, dbMessages?.join(' | ') || error.message || 'Server error');
    }
};

const DashboardOverview = async (req, res) => {
    try {
        const userId = req.userId;
        const roleId = req.roleId;
        const now = new Date();

        const [user, role] = await Promise.all([
            userModel.findOne({
                where: { id: userId, is_deleted: false },
                include: [{ model: companyModel, as: 'company', attributes: ['id', 'name'] }],
            }),
            roleModel.findOne({ where: { id: roleId, is_deleted: false }, raw: true }),
        ]);
        if (!role || !user) return ResponseService.notFound(res, 'User or role not found');

        const roleLower = role.name.trim().toLowerCase();
        const isAdmin = ADMIN_ROLES.includes(roleLower);
        const isSuperAdmin = roleLower === 'super admin' || roleLower === 'superadmin';
        const companyId = req.companyId || user.company_id;

        // 1. Modules & Menus + Access
        const [allActiveModules, allMenus, plans] = await Promise.all([
            moduleModel.findAll({
                where: { is_deleted: false, status: true },
                attributes: ['id', 'name', 'url', 'icon'],
                order: [['name', 'ASC']],
                raw: true,
            }),
            menuModel.findAll({
                where: { is_deleted: false, status: true },
                attributes: ['id', 'module_id', 'parent_menu_id', 'name', 'url', 'icon'],
                order: [['name', 'ASC']],
                raw: true,
            }),
            modulePlanModel.findAll({
                where: { is_deleted: false, status: true },
                attributes: ['id', 'module_id', 'plan_type', 'amount'],
                raw: true,
            }),
        ]);

        const menusByModule = new Map();
        for (const m of allMenus) {
            if (!menusByModule.has(m.module_id)) menusByModule.set(m.module_id, []);
            menusByModule.get(m.module_id).push(m);
        }

        const modules = allActiveModules.filter((m) => !isFixedSidebarModule(m));

        const plansCountByModule = new Map();
        for (const p of plans) {
            plansCountByModule.set(p.module_id, (plansCountByModule.get(p.module_id) || 0) + 1);
        }

        const effective = isAdmin ? new Map() : await getEffectivePermissions(userId, roleId);
        const paymentByModule = new Map();

        if (!isAdmin) {
            const payments = await userModulePaymentModel.findAll({
                where: { user_id: userId },
                attributes: ['module_id', 'is_paid', 'starts_at', 'expires_at'],
                raw: true,
            });
            for (const p of payments) {
                const expiresAt = p.expires_at ? new Date(p.expires_at) : null;
                const notExpired = !expiresAt || expiresAt > now;
                const entry = {
                    active: !!p.is_paid && notExpired,
                    starts_at: p.starts_at ?? null,
                    expires_at: p.expires_at ?? null,
                };
                const prev = paymentByModule.get(p.module_id);
                if (!prev || (entry.active && !prev.active) || (entry.active === prev.active && new Date(entry.expires_at || 0) > new Date(prev.expires_at || 0))) {
                    paymentByModule.set(p.module_id, entry);
                }
            }
        }

        const accessibleModules = [];
        const unsubscribedModules = [];
        let totalAccessibleMenus = 0;

        for (const mod of modules) {
            const modMenus = menusByModule.get(mod.id) || [];
            if (isAdmin) {
                const fullMenus = modMenus.map((m) => ({
                    id: m.id,
                    name: m.name,
                    url: m.url,
                    icon: m.icon,
                    parent_menu_id: m.parent_menu_id,
                    can_view: true,
                    can_add: true,
                    can_edit: true,
                    can_delete: true,
                }));
                totalAccessibleMenus += fullMenus.length;
                accessibleModules.push({
                    id: mod.id,
                    name: mod.name,
                    icon: mod.icon,
                    expires_at: null,
                    menu_count: fullMenus.length,
                    menus: fullMenus,
                });
            } else {
                const pay = paymentByModule.get(mod.id);
                const isPaid = pay?.active === true;
                if (!isPaid) {
                    unsubscribedModules.push({
                        id: mod.id,
                        name: mod.name,
                        icon: mod.icon,
                        total_menus: modMenus.length,
                    });
                    continue;
                }

                const hasExplicit = modMenus.some((m) => effective.has(m.id));
                const grantedMenus = modMenus
                    .filter(m => canShowDriverMenu(m, effective))
                    .filter((m) => !hasExplicit || (effective.get(m.id) && FLAGS.some((f) => effective.get(m.id)[f])))
                    .map((m) => {
                        const p = effective.get(m.id);
                        return {
                            id: m.id,
                            name: m.name,
                            url: m.url,
                            icon: m.icon,
                            parent_menu_id: m.parent_menu_id,
                            can_view: !hasExplicit ? true : Boolean(p?.can_view),
                            can_add: !hasExplicit ? true : Boolean(p?.can_add),
                            can_edit: !hasExplicit ? true : Boolean(p?.can_edit),
                            can_delete: !hasExplicit ? true : Boolean(p?.can_delete),
                        };
                    });
                totalAccessibleMenus += grantedMenus.length;
                accessibleModules.push({
                    id: mod.id,
                    name: mod.name,
                    icon: mod.icon,
                    expires_at: pay.expires_at ?? null,
                    menu_count: grantedMenus.length,
                    menus: grantedMenus,
                });
            }
        }

        // 2. Scope for Devices, Payments, Users
        let userIdsScope = [userId];
        if (!isAdmin) {
            try {
                const subtree = await getSubtreeIds(userId);
                userIdsScope = [userId, ...subtree.map((id) => String(id))];
            } catch {
                userIdsScope = [userId];
            }
        }

        // 3. Devices & SIM Health
        const devFilters = ['d.is_deleted = 0', 'd.is_active = 1'];
        // Same rule as the Inventory screen: a device held by the logged-in user is Available to them
        const devReplacements = { viewerId: userId };
        const devAvailable = '(d.assigned_by_user_id IS NULL OR d.user_id = :viewerId)';
        if (!isSuperAdmin) {
            devFilters.push('d.company_id = :companyId');
            devReplacements.companyId = companyId;
        }
        if (!isAdmin) {
            devFilters.push('(d.user_id IN (:userIds) OR d.assigned_by_user_id IN (:userIds))');
            devReplacements.userIds = userIdsScope;
        }
        const devWhere = devFilters.join(' AND ');

        const [devSummaryRow] = await safeQuery(
            `SELECT COUNT(*) AS total,
                    SUM(CASE WHEN ${devAvailable} THEN 0 ELSE 1 END) AS assigned,
                    SUM(CASE WHEN ${devAvailable} THEN 1 ELSE 0 END) AS available
             FROM portal_device_master d
             WHERE ${devWhere}`,
            devReplacements,
            [{ total: 0, assigned: 0, available: 0 }]
        );

        const simRows = await safeQuery(
            `SELECT UPPER(ISNULL(s.filter_key, 'OTHER')) AS k, COUNT(*) AS cnt
             FROM portal_device_master d
             INNER JOIN sim_master s ON d.device_id = s.fk_product_id
             WHERE ${devWhere}
             GROUP BY UPPER(ISNULL(s.filter_key, 'OTHER'))`,
            devReplacements,
            []
        );
        const simMap = new Map(simRows.map((r) => [r.k, Number(r.cnt || 0)]));
        const simLive = (simMap.get('LIVE') || 0) + (simMap.get('ACTIVE') || 0);
        const simInactive = simMap.get('INACTIVE') || 0;
        const simRenewal = (simMap.get('RENEWAL') || 0) + (simMap.get('SUSPENDED') || 0);
        const simExpired = (simMap.get('REACTIVATION') || 0) + (simMap.get('EXPIRED') || 0) + (simMap.get('TERMINATED') || 0);
        const simOther = simMap.get('OTHER') || 0;

        const recentDevices = await safeQuery(
            `SELECT TOP (6) d.device_id, d.uid, d.imei, d.iccid, d.created_date,
                    CASE WHEN ${devAvailable} THEN 'Available' ELSE 'Assigned' END AS device_stage,
                    md.device_model_name AS model_name,
                    s.card_status, s.card_state, s.filter_key, s.valid_till_date,
                    CONCAT(um.first_name, ' ', ISNULL(um.last_name, '')) AS owner_name
             FROM portal_device_master d
             LEFT JOIN master_device_make_model md ON d.fk_device_model_id = md.pk_device_model_id
             OUTER APPLY (
               SELECT TOP (1) sim.card_status, sim.card_state, sim.filter_key, sim.valid_till_date
               FROM sim_master sim
               WHERE sim.fk_product_id = d.device_id
               ORDER BY CASE WHEN sim.iccid = d.iccid THEN 0 ELSE 1 END, sim.sim_id DESC
             ) s
             LEFT JOIN user_master um ON d.user_id = um.id
             WHERE ${devWhere}
             ORDER BY d.device_id DESC`,
            devReplacements,
            []
        );

        // Activation requests summary
        const actFilters = ['1 = 1'];
        const actReplacements = {};
        if (!isSuperAdmin) {
            actFilters.push('ar.company_id = :companyId');
            actReplacements.companyId = companyId;
        }
        if (!isAdmin) {
            actFilters.push('ar.user_id IN (:userIds)');
            actReplacements.userIds = userIdsScope;
        }
        const [actSummary] = await safeQuery(
            `SELECT COUNT(*) AS total,
                    SUM(CASE WHEN st.fk_status IN (1, 2) OR st.fk_status IS NULL THEN 1 ELSE 0 END) AS pending,
                    SUM(CASE WHEN st.fk_status = 3 THEN 1 ELSE 0 END) AS approved
             FROM device_activation_request ar
             OUTER APPLY (
               SELECT TOP (1) s.fk_status
               FROM device_activation_request_status s
               WHERE s.fk_ar_id = ar.id
               ORDER BY s.id DESC
             ) st
             WHERE ${actFilters.join(' AND ')}`,
            actReplacements,
            [{ total: 0, pending: 0, approved: 0 }]
        );

        // 4. Payments (Module subscription orders + Customer billing payments + Wallet)
        const months = buildLastSixMonths(now);
        const monthMap = new Map(months.map((m) => [m.key, m]));
        const sixMonthsStart = new Date(now.getFullYear(), now.getMonth() - 5, 1);
        const thisMonthKey = `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}`;

        const modPayFilter = isAdmin
            ? (isSuperAdmin ? '1 = 1' : 'u.company_id = :companyId')
            : 'o.user_id = :userId';
        const payReplacements = { userId, companyId, sixMonthsStart };

        const [modPayTotals] = await safeQuery(
            `SELECT
                ISNULL(SUM(CASE WHEN o.status = 'PAID' THEN o.amount ELSE 0 END), 0) AS paid_amount,
                SUM(CASE WHEN o.status = 'PAID' THEN 1 ELSE 0 END) AS paid_count,
                SUM(CASE WHEN o.status = 'CREATED' THEN 1 ELSE 0 END) AS pending_count,
                SUM(CASE WHEN o.status = 'FAILED' THEN 1 ELSE 0 END) AS failed_count
             FROM module_payment_order o
             LEFT JOIN user_master u ON o.user_id = u.id
             WHERE ${modPayFilter}`,
            payReplacements,
            [{ paid_amount: 0, paid_count: 0, pending_count: 0, failed_count: 0 }]
        );

        const modMonthlyRows = await safeQuery(
            `SELECT FORMAT(COALESCE(o.paid_at, o.created_at), 'yyyy-MM') AS ym,
                    ISNULL(SUM(o.amount), 0) AS amount,
                    COUNT(*) AS cnt
             FROM module_payment_order o
             LEFT JOIN user_master u ON o.user_id = u.id
             WHERE ${modPayFilter} AND o.status = 'PAID' AND COALESCE(o.paid_at, o.created_at) >= :sixMonthsStart
             GROUP BY FORMAT(COALESCE(o.paid_at, o.created_at), 'yyyy-MM')`,
            payReplacements,
            []
        );
        for (const r of modMonthlyRows) {
            const bucket = monthMap.get(r.ym);
            if (bucket) {
                bucket.module_amount += Number(r.amount || 0);
                bucket.count += Number(r.cnt || 0);
            }
        }

        const custPayFilter = isAdmin
            ? (isSuperAdmin ? 'cp.is_deleted = 0' : 'cp.is_deleted = 0 AND cp.company_id = :companyId')
            : 'cp.is_deleted = 0 AND cp.customer_id = :userId';

        const custPayTotal = await safeScalar(
            `SELECT ISNULL(SUM(cp.payment_amount), 0) AS total
             FROM customer_payment cp
             WHERE ${custPayFilter}`,
            payReplacements,
            0
        );

        const custMonthlyRows = await safeQuery(
            `SELECT FORMAT(cp.created_date, 'yyyy-MM') AS ym,
                    ISNULL(SUM(cp.payment_amount), 0) AS amount,
                    COUNT(*) AS cnt
             FROM customer_payment cp
             WHERE ${custPayFilter} AND cp.created_date >= :sixMonthsStart
             GROUP BY FORMAT(cp.created_date, 'yyyy-MM')`,
            payReplacements,
            []
        );
        for (const r of custMonthlyRows) {
            const bucket = monthMap.get(r.ym);
            if (bucket) {
                bucket.billing_amount += Number(r.amount || 0);
                bucket.count += Number(r.cnt || 0);
            }
        }

        for (const m of months) {
            m.total_amount = Number((m.module_amount + m.billing_amount).toFixed(2));
            m.module_amount = Number(m.module_amount.toFixed(2));
            m.billing_amount = Number(m.billing_amount.toFixed(2));
        }

        const thisMonthBucket = monthMap.get(thisMonthKey);
        const thisMonthAmount = thisMonthBucket ? thisMonthBucket.total_amount : 0;

        const moduleSpendRows = await safeQuery(
            `SELECT o.module_id, m.name AS module_name,
                    ISNULL(SUM(CASE WHEN o.status = 'PAID' THEN o.amount ELSE 0 END), 0) AS amount,
                    SUM(CASE WHEN o.status = 'PAID' THEN 1 ELSE 0 END) AS orders_count
             FROM module_payment_order o
             INNER JOIN module_master m ON o.module_id = m.id
             LEFT JOIN user_master u ON o.user_id = u.id
             WHERE ${modPayFilter} AND o.status = 'PAID'
             GROUP BY o.module_id, m.name
             ORDER BY amount DESC`,
            payReplacements,
            []
        );

        const recentPayments = await safeQuery(
            `SELECT TOP (8) o.id, o.amount, o.status, o.razorpay_payment_id,
                    COALESCE(o.paid_at, o.created_at) AS date,
                    m.name AS module_name,
                    p.plan_type,
                    CONCAT(u.first_name, ' ', ISNULL(u.last_name, '')) AS user_name,
                    u.user_name AS username
             FROM module_payment_order o
             LEFT JOIN module_master m ON o.module_id = m.id
             LEFT JOIN module_plan p ON o.plan_id = p.id
             LEFT JOIN user_master u ON o.user_id = u.id
             WHERE ${modPayFilter}
             ORDER BY COALESCE(o.paid_at, o.created_at) DESC`,
            payReplacements,
            []
        );

        const walletBalance = await safeScalar(
            isAdmin
                ? (isSuperAdmin
                    ? `SELECT ISNULL(SUM(wallet_balance), 0) FROM user_wallets`
                    : `SELECT ISNULL(SUM(wallet_balance), 0) FROM user_wallets WHERE company_id = :companyId`)
                : `SELECT ISNULL(SUM(wallet_balance), 0) FROM user_wallets WHERE user_id = :userId`,
            payReplacements,
            0
        );

        // 5. Admin-specific platform metrics
        let totalUsers = 0;
        let activeUsers = 0;
        let totalCompanies = 0;
        let totalRoles = 0;
        let activeSubscriptions = 0;
        let pendingOrderRequests = 0;
        let openComplaints = 0;
        let moduleOverview = [];

        if (isAdmin) {
            const userWhere = isSuperAdmin ? 'is_deleted = 0' : 'is_deleted = 0 AND company_id = :companyId';
            const [userCounts] = await safeQuery(
                `SELECT COUNT(*) AS total,
                        SUM(CASE WHEN status = 1 THEN 1 ELSE 0 END) AS active
                 FROM user_master
                 WHERE ${userWhere}`,
                { companyId },
                [{ total: 0, active: 0 }]
            );
            totalUsers = Number(userCounts?.total || 0);
            activeUsers = Number(userCounts?.active || 0);

            totalCompanies = isSuperAdmin
                ? await safeScalar(`SELECT COUNT(*) FROM company_master WHERE is_deleted = 0`)
                : 1;

            totalRoles = await safeScalar(
                isSuperAdmin
                    ? `SELECT COUNT(*) FROM role_master WHERE is_deleted = 0`
                    : `SELECT COUNT(*) FROM role_master WHERE is_deleted = 0 AND company_id = :companyId`,
                { companyId }
            );

            const activeSubRows = await safeQuery(
                `SELECT ump.module_id, COUNT(DISTINCT ump.user_id) AS subscribers
                 FROM user_module_payment ump
                 INNER JOIN user_master u ON ump.user_id = u.id
                 WHERE ump.is_paid = 1
                   AND (ump.expires_at IS NULL OR ump.expires_at > GETDATE())
                   AND u.is_deleted = 0
                   ${isSuperAdmin ? '' : 'AND u.company_id = :companyId'}
                 GROUP BY ump.module_id`,
                { companyId },
                []
            );
            const subMap = new Map(activeSubRows.map((r) => [r.module_id, Number(r.subscribers || 0)]));
            activeSubscriptions = activeSubRows.reduce((s, r) => s + Number(r.subscribers || 0), 0);

            const spendMap = new Map(moduleSpendRows.map((r) => [r.module_id, Number(r.amount || 0)]));
            moduleOverview = modules.map((mod) => ({
                id: mod.id,
                name: mod.name,
                icon: mod.icon,
                total_menus: (menusByModule.get(mod.id) || []).length,
                active_subscribers: subMap.get(mod.id) || 0,
                total_revenue: Number((spendMap.get(mod.id) || 0).toFixed(2)),
                plans_count: plansCountByModule.get(mod.id) || 0,
            }));

            pendingOrderRequests = await safeScalar(
                `SELECT COUNT(*) FROM user_request WHERE request_status = 1 ${isSuperAdmin ? '' : 'AND company_id = :companyId'}`,
                { companyId }
            );

            openComplaints = await safeScalar(
                `SELECT COUNT(*) FROM user_complaint WHERE is_closed = 0 ${isSuperAdmin ? '' : 'AND company_id = :companyId'}`,
                { companyId }
            );
        }

        const moduleAmount = Number(modPayTotals?.paid_amount || 0);
        const billingAmount = Number(custPayTotal || 0);
        const totalPaymentsAmount = Number((moduleAmount + billingAmount).toFixed(2));

        const totalDevices = Number(devSummaryRow?.total || 0);
        const assignedDevices = Number(devSummaryRow?.assigned || 0);
        const availableDevices = Number(devSummaryRow?.available || 0);

        const expiringSoonSubs = !isAdmin
            ? accessibleModules.filter((m) => {
                if (!m.expires_at) return false;
                const diffDays = (new Date(m.expires_at).getTime() - now.getTime()) / 86400000;
                return diffDays >= 0 && diffDays <= 7;
            }).length
            : 0;

        return ResponseService.success(res, 'Success', {
            is_admin: isAdmin,
            is_super_admin: isSuperAdmin,
            user: {
                id: user.id,
                name: [user.first_name, user.last_name].filter(Boolean).join(' ').trim() || user.user_name,
                role: role.rolename || role.name,
                company_name: user.company?.name || '',
            },
            summary: {
                total_modules: modules.length,
                accessible_modules: accessibleModules.length,
                pending_payment_modules: unsubscribedModules.length,
                accessible_menus: totalAccessibleMenus,
                expiring_soon_subscriptions: expiringSoonSubs,
                total_devices: totalDevices,
                assigned_devices: assignedDevices,
                available_devices: availableDevices,
                active_sim_devices: simLive,
                expiring_sim_devices: simRenewal,
                expired_sim_devices: simExpired,
                pending_activations: Number(actSummary?.pending || 0),
                total_module_payments: Number(moduleAmount.toFixed(2)),
                total_customer_payments: Number(billingAmount.toFixed(2)),
                total_payments_amount: totalPaymentsAmount,
                paid_orders_count: Number(modPayTotals?.paid_count || 0),
                this_month_payments: Number(thisMonthAmount.toFixed(2)),
                wallet_balance: Number(Number(walletBalance || 0).toFixed(2)),
                total_users: totalUsers,
                active_users: activeUsers,
                total_companies: totalCompanies,
                total_roles: totalRoles,
                active_subscriptions: activeSubscriptions,
                total_module_plans: plans.length,
                pending_order_requests: pendingOrderRequests,
                open_complaints: openComplaints,
            },
            accessible_modules: accessibleModules,
            unsubscribed_modules: unsubscribedModules,
            devices: {
                total: totalDevices,
                assigned: assignedDevices,
                available: availableDevices,
                sim_status: {
                    live: simLive,
                    inactive: simInactive,
                    renewal: simRenewal,
                    expired: simExpired,
                    other: simOther,
                },
                activations: {
                    total: Number(actSummary?.total || 0),
                    pending: Number(actSummary?.pending || 0),
                    approved: Number(actSummary?.approved || 0),
                },
                recent: recentDevices.map((d) => ({
                    device_id: d.device_id,
                    uid: d.uid,
                    imei: d.imei,
                    iccid: d.iccid,
                    model_name: d.model_name || '—',
                    device_stage: d.device_stage,
                    sim_status: d.card_status || d.card_state || d.filter_key || 'N/A',
                    valid_till_date: d.valid_till_date || null,
                    owner_name: (d.owner_name || '').trim() || '—',
                    created_date: d.created_date || null,
                })),
            },
            payments: {
                total_amount: totalPaymentsAmount,
                module_amount: Number(moduleAmount.toFixed(2)),
                billing_amount: Number(billingAmount.toFixed(2)),
                this_month_amount: Number(thisMonthAmount.toFixed(2)),
                paid_count: Number(modPayTotals?.paid_count || 0),
                pending_count: Number(modPayTotals?.pending_count || 0),
                failed_count: Number(modPayTotals?.failed_count || 0),
                wallet_balance: Number(Number(walletBalance || 0).toFixed(2)),
                monthly_trend: months,
                by_module: moduleSpendRows.map((r) => ({
                    module_id: r.module_id,
                    module_name: r.module_name,
                    amount: Number(Number(r.amount || 0).toFixed(2)),
                    orders_count: Number(r.orders_count || 0),
                })),
                recent: recentPayments.map((r) => ({
                    id: r.id,
                    user_name: (r.user_name || '').trim() || r.username || '—',
                    module_name: r.module_name || '—',
                    plan_type: r.plan_type || '—',
                    amount: Number(Number(r.amount || 0).toFixed(2)),
                    status: r.status,
                    payment_id: r.razorpay_payment_id || null,
                    date: r.date,
                })),
            },
            admin_insights: {
                module_overview: moduleOverview,
                open_complaints: openComplaints,
                pending_orders: pendingOrderRequests,
            },
        });
    } catch (error) {
        const dbMessages = error.original?.errors?.map((e) => e.message);
        console.error('DashboardOverview error:', dbMessages ?? error);
        return ResponseService.error(res, dbMessages?.join(' | ') || error.message || 'Server error');
    }
};

export { Dashboard, DashboardOverview };
