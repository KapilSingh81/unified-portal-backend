import { gstSplit } from "../masterService/gstMasterService.js";
import { randomBytes } from "node:crypto";
import QRCode from "qrcode";
import { Op, QueryTypes, UniqueConstraintError } from "sequelize";
import { sequelize } from "../../config/db.config.js";
import {
  account_device_plan, account_device_plan_gst, account_device_request, account_device_request_item, account_order_bill,
  account_topup, account_upi, Master_GST, master_device_make_model, portal_device_master, userModel,
} from "../../models/index.js";
import { logAction } from "../../utils/auditLog.js";
import { isValidDate } from "../../utils/helper.js";
import { getDirectUserIds } from "../../utils/moduleAccess.js";
import { linkDeviceWithCustomer } from "../../utils/portalHelpers.js";
import { canMakeDevicePlans, getWalletRole, isWalletBuyer as isBuyer, isWalletSeller } from "../../utils/userType.js";
import { isUuid } from "../../utils/validate.js";
import { findAddresses } from "./shippingAddressService.js";
import { AccountError, fromPaise, getBalance, movePoints, toPaise } from "./walletService.js";

/**
 * Account section. Every user pays their direct seller by UPI or in cash and gets the same number of points (1 rupee = 1 point);
 * the points pay for device requests, which also go only to that seller:
 * Dealer / Reseller -> Manufacturer, Customer -> their dealer, or the Manufacturer when they have none.
 * The Manufacturer is the top of the chain: they only sell. Admin has no account.
 */

const UPI_RE = /^[a-z0-9._-]{2,60}@[a-z][a-z0-9]{1,30}$/i;
const MAX_AMOUNT = 10000000;
export const MAX_QTY = 1000;
/** Not finished: devices can still be sent or points returned. Devices go out only after the order is accepted. */
const OPEN = ["PENDING", "ACCEPTED", "PARTIAL"];
const CAN_SEND = ["ACCEPTED", "PARTIAL"];
const REQUEST_STATUSES = ["PENDING", "ACCEPTED", "PARTIAL", "DISPATCHED", "REJECTED", "CANCELLED", "CLOSED"];
const CASH = "CASH"; // in place of the UPI ID of a cash payment
const TOPUP_STATUSES = ["PENDING", "APPROVED", "REJECTED"];
export const NAME_SQL = (user, profile) =>
  `COALESCE(NULLIF(${profile}.org_name, ''), NULLIF(LTRIM(RTRIM(CONCAT(${user}.first_name, ' ', ${user}.last_name))), ''), ${user}.user_name)`;

export const ok = (message, data = null) => ({ status: 200, message, data });
export const fail = (status, message) => { throw new AccountError(status, message); };
const text = (value, max = 300) => String(value ?? "").trim().slice(0, max);
export const select = (sql, replacements, transaction) =>
  sequelize.query(sql, { replacements, transaction, type: QueryTypes.SELECT });

export const requireSeller = (actor) => {
  if (!isWalletSeller(actor.user.role)) fail(403, "Only a seller can do this");
};

const requirePlanMaker = (actor) => {
  if (!canMakeDevicePlans(actor.user.role)) fail(403, "Only the Manufacturer can manage device plans");
};

/** Everybody above this user, nearest first. */
const loadChain = async (user) => {
  const rows = await select(
    `WITH up AS (
       SELECT id, parentId, 0 AS lvl FROM user_master WHERE id = :userId
       UNION ALL
       SELECT p.id, p.parentId, up.lvl + 1 FROM user_master p INNER JOIN up ON p.id = up.parentId
       WHERE up.id <> up.parentId AND up.lvl < 50
     )
     SELECT u.id, u.company_id, u.status, u.is_deleted, r.name AS role_name, r.rolename, ${NAME_SQL("u", "p")} AS seller_name
     FROM up INNER JOIN user_master u ON u.id = up.id
     INNER JOIN role_master r ON r.id = u.role_id
     LEFT JOIN user_profile p ON p.user_id = u.id
     WHERE up.lvl > 0 ORDER BY up.lvl OPTION (MAXRECURSION 100)`,
    { userId: user.id }
  );
  return rows.map((row) => ({ ...row, role: { name: row.role_name, rolename: row.rolename } }));
};
/** The nearest user above with a fitting role, or null. A switched-off one is not skipped: the user still belongs to them. */
const nearest = (chain, fits) => {
  const row = chain.find((up) => fits(up.role));
  return row && row.status && !row.is_deleted ? { id: row.id, name: row.seller_name } : null;
};

/** The one seller this user pays and orders from, or null. */
export const findSeller = async (user) => (isBuyer(user.role) ? nearest(await loadChain(user), isWalletSeller) : null);

/** The Manufacturer whose device plans this user orders on, also when a dealer is the seller. */
export const requirePlanOwner = async (user) =>
  nearest(await loadChain(user), canMakeDevicePlans) ?? fail(400, "No active Manufacturer is linked to your account");

export const requireBuyer = async (actor) => {
  if (!isBuyer(actor.user.role)) fail(403, "Your role does not buy points or devices");
  const seller = await findSeller(actor.user);
  if (!seller) fail(400, "No active seller is linked to your account");
  return seller;
};

export const paging = (query) => {
  const page = Math.max(1, Math.trunc(Number(query.page)) || 1);
  const limit = Math.min(100, Math.max(1, Math.trunc(Number(query.limit)) || 10));
  return { page, limit, offset: (page - 1) * limit };
};
export const paged = (rows, total, { page, limit }) => ({ rows, total: Number(total ?? 0), page, limit });

// ---------------------------------------------------------------- overview

export const getSummary = async (actor) => {
  const { user } = actor;
  if (!getWalletRole(user.role)) fail(403, "Your role has no account");
  const canSell = isWalletSeller(user.role);
  const seller = await findSeller(user);
  const sellerUpi = seller ? await account_upi.findByPk(seller.id, { raw: true }) : null;

  const data = {
    can_buy: isBuyer(user.role),
    can_sell: canSell,
    balance: await getBalance(user),
    seller: seller ? { name: seller.name, upi_id: sellerUpi?.upi_id ?? null, payee_name: sellerUpi?.payee_name ?? null } : null,
    upi: canSell ? await account_upi.findByPk(user.id, { attributes: ["upi_id", "payee_name"], raw: true }) : null,
    buying: null,
    selling: null,
  };

  if (data.can_buy) {
    const [row] = await select(
      `SELECT (SELECT COUNT(*) FROM account_topup WHERE buyer_id = :id AND status = 'PENDING') AS pending_topups,
              (SELECT ISNULL(SUM(amount), 0) FROM account_topup WHERE buyer_id = :id AND status = 'PENDING') AS pending_points,
              (SELECT COUNT(*) FROM account_device_request WHERE buyer_id = :id AND status IN ('PENDING','ACCEPTED','PARTIAL')) AS open_requests,
              (SELECT ISNULL(SUM(dispatched_qty), 0) FROM account_device_request WHERE buyer_id = :id) AS devices_received`,
      { id: user.id }
    );
    data.buying = Object.fromEntries(Object.entries(row).map(([key, value]) => [key, Number(value)]));
  }
  if (canSell) {
    const now = new Date();
    const [[row], buyers] = await Promise.all([
      select(
        `SELECT (SELECT COUNT(*) FROM account_topup WHERE seller_id = :id AND status = 'PENDING') AS pending_topups,
                (SELECT COUNT(*) FROM account_device_request WHERE seller_id = :id AND status IN ('PENDING','ACCEPTED','PARTIAL')) AS open_requests,
                (SELECT ISNULL(SUM(amount), 0) FROM account_topup WHERE seller_id = :id AND status = 'APPROVED') AS received_total,
                (SELECT ISNULL(SUM(amount), 0) FROM account_topup WHERE seller_id = :id AND status = 'APPROVED' AND action_at >= :month) AS received_month,
                (SELECT ISNULL(SUM(dispatched_qty), 0) FROM account_device_request WHERE seller_id = :id) AS devices_sold,
                (SELECT COUNT(*) FROM portal_device_master WHERE user_id = :id AND is_deleted = 0 AND is_active = 1) AS stock`,
        { id: user.id, month: new Date(now.getFullYear(), now.getMonth(), 1) }
      ),
      getBuyers(actor),
    ]);
    data.selling = {
      ...Object.fromEntries(Object.entries(row).map(([key, value]) => [key, Number(value)])),
      buyers: buyers.data.length,
      buyer_points: Number(fromPaise(buyers.data.reduce((sum, buyer) => sum + toPaise(buyer.balance), 0))),
    };
  }
  return ok("Account summary", data);
};

/** Users who pay this seller, with the points they still hold. */
export const getBuyers = async (actor) => {
  requireSeller(actor);
  const ids = await getDirectUserIds(actor.user.id);
  if (!ids.length) return ok("Buyers", []);
  const rows = await select(
    `SELECT u.id, u.contact, r.name AS role_name, r.rolename, ${NAME_SQL("u", "p")} AS name, ISNULL(w.wallet_balance, 0) AS balance,
            (SELECT ISNULL(SUM(t.amount), 0) FROM account_topup t WHERE t.buyer_id = u.id AND t.seller_id = :sellerId AND t.status = 'APPROVED') AS paid,
            (SELECT ISNULL(SUM(q.dispatched_qty), 0) FROM account_device_request q WHERE q.buyer_id = u.id AND q.seller_id = :sellerId) AS devices
     FROM user_master u
     INNER JOIN role_master r ON r.id = u.role_id
     LEFT JOIN user_profile p ON p.user_id = u.id
     LEFT JOIN user_wallets w ON w.user_id = u.id AND w.company_id = u.company_id
     WHERE u.id IN (:ids) ORDER BY name`,
    { ids, sellerId: actor.user.id }
  );
  return ok("Buyers", rows
    .filter((row) => isBuyer({ name: row.role_name, rolename: row.rolename }))
    .map(({ role_name, rolename, ...row }) => ({
      ...row, role: rolename || role_name, balance: Number(row.balance), paid: Number(row.paid), devices: Number(row.devices),
    })));
};

export const getPassbook = async (query, actor) => {
  const p = paging(query);
  const { user } = actor;
  const filters = [];
  const replacements = { userId: user.id, companyId: user.company_id, offset: p.offset, limit: p.limit };
  for (const [key, sql] of [["from", "x.transaction_time >= :from"], ["to", "x.transaction_time < DATEADD(DAY, 1, CAST(:to AS datetimeoffset))"]]) {
    if (!query[key]) continue;
    if (!/^\d{4}-\d{2}-\d{2}$/.test(query[key]) || Number.isNaN(Date.parse(query[key]))) fail(400, "Date is not valid");
    replacements[key] = `${query[key]} 00:00:00 +05:30`;
    filters.push(sql);
  }
  if (["CREDIT", "DEBIT"].includes(query.type)) {
    filters.push("x.transaction_type = :type");
    replacements.type = query.type;
  }
  const rows = await select(
    `SELECT x.*, COUNT(*) OVER () AS total_rows FROM (
       SELECT t.transaction_id, t.transaction_type, t.amount, t.description, t.transaction_time,
              SUM(CASE WHEN t.transaction_type = 'CREDIT' THEN t.amount ELSE -t.amount END)
                OVER (ORDER BY t.transaction_time, t.transaction_id ROWS UNBOUNDED PRECEDING) AS balance_after
       FROM user_wallet_transactions t
       INNER JOIN user_wallets w ON w.wallet_id = t.wallet_id
       WHERE w.user_id = :userId AND w.company_id = :companyId
     ) x ${filters.length ? `WHERE ${filters.join(" AND ")}` : ""}
     ORDER BY x.transaction_time DESC, x.transaction_id DESC OFFSET :offset ROWS FETCH NEXT :limit ROWS ONLY`,
    replacements
  );
  return ok("Passbook", paged(
    rows.map(({ total_rows, ...row }) => ({ ...row, has_bill: row.ship_name !== null, amount: Number(row.amount), balance_after: Number(row.balance_after) })),
    rows[0]?.total_rows, p
  ));
};

// ---------------------------------------------------------------- UPI and points

export const saveUpi = async (body, actor) => {
  requireSeller(actor);
  const upi_id = text(body.upi_id, 100).toLowerCase();
  const payee_name = text(body.payee_name, 100);
  if (!UPI_RE.test(upi_id)) fail(400, "Enter a valid UPI ID, like name@bank");
  if (!payee_name) fail(400, "Name on the UPI account is required");
  const old = await account_upi.findByPk(actor.user.id, { raw: true });
  const values = { user_id: actor.user.id, upi_id, payee_name, updated_at: new Date() };
  if (old) await account_upi.update(values, { where: { user_id: actor.user.id } });
  else await account_upi.create(values);
  await logAction({ userId: actor.user.id, tableName: "account_upi", actionType: old ? "UPDATE" : "CREATE", recordId: actor.user.id, oldValues: old, newValues: { upi_id, payee_name } });
  return ok("UPI ID saved", { upi_id, payee_name });
};

const readAmount = (value) => {
  const raw = String(value ?? "").trim();
  if (!/^\d{1,8}(\.\d{1,2})?$/.test(raw) || Number(raw) < 1 || Number(raw) > MAX_AMOUNT) {
    fail(400, "Enter an amount from ₹1 to ₹1,00,00,000");
  }
  return toPaise(raw);
};

const sellerUpiOf = async (seller) => {
  const upi = await account_upi.findByPk(seller.id, { raw: true });
  if (!upi) fail(400, `${seller.name} has not added a UPI ID yet`);
  return upi;
};

/** UPI payment link and its QR code for the amount. */
export const getUpiQr = async (query, actor) => {
  const paise = readAmount(query.amount);
  const upi = await sellerUpiOf(await requireBuyer(actor));
  const params = Object.entries({ pa: upi.upi_id, pn: upi.payee_name, am: fromPaise(paise), cu: "INR", tn: "Add points" })
    .map(([key, value]) => `${key}=${key === "pa" ? value : encodeURIComponent(value)}`).join("&");
  const link = `upi://pay?${params}`;
  return ok("UPI QR", { link, qr: await QRCode.toDataURL(link, { width: 240, margin: 1 }), upi_id: upi.upi_id, payee_name: upi.payee_name });
};

/** Cash handed to the seller: there is no UTR, so the payment gets a slip number that both sides see. */
const addCashTopup = async (paise, seller, actor) => {
  const amount = fromPaise(paise);
  const row = await sequelize.transaction(async (transaction) => {
    // A second click must not ask for the same cash twice
    await sequelize.query(
      "EXEC sp_getapplock @Resource = :name, @LockMode = 'Exclusive', @LockOwner = 'Transaction', @LockTimeout = 10000",
      { replacements: { name: `account_cash_${String(actor.user.id).toLowerCase()}` }, transaction }
    );
    const waiting = await account_topup.count({ where: { buyer_id: actor.user.id, seller_id: seller.id, upi_id: CASH, amount, status: "PENDING" }, transaction });
    if (waiting) fail(409, `A cash request of ₹${Number(amount)} is already waiting for ${seller.name}`);
    return account_topup.create({
      company_id: actor.user.company_id, buyer_id: actor.user.id, seller_id: seller.id,
      amount, utr: `${CASH}${randomBytes(4).toString("hex").toUpperCase()}`, upi_id: CASH, status: "PENDING", created_at: new Date(),
    }, { transaction });
  });
  return { status: 201, message: `Cash request ${row.utr} sent to ${seller.name}. Points are added when they accept it`, data: { id: row.id, utr: row.utr } };
};

export const addTopup = async (body, actor) => {
  const paise = readAmount(body.amount);
  const mode = body.mode ?? "UPI";
  if (!["UPI", CASH].includes(mode)) fail(400, "Choose UPI or cash");
  if (mode === CASH) return addCashTopup(paise, await requireBuyer(actor), actor);
  const utr = text(body.utr, 20);
  if (!/^\d{12}$/.test(utr)) fail(400, "Enter the 12-digit UTR number of the UPI payment");
  const seller = await requireBuyer(actor);
  const upi = await sellerUpiOf(seller);
  try {
    const row = await account_topup.create({
      company_id: actor.user.company_id, buyer_id: actor.user.id, seller_id: seller.id,
      amount: fromPaise(paise), utr, upi_id: upi.upi_id, status: "PENDING", created_at: new Date(),
    });
    return { status: 201, message: `Sent to ${seller.name}. Points are added when they confirm the payment`, data: { id: row.id } };
  } catch (error) {
    if (error instanceof UniqueConstraintError) fail(409, "This UTR number is already used");
    throw error;
  }
};

/** side = "sent" (my payments) or "received" (payments of my buyers). */
export const getTopups = async (query, actor) => {
  const received = query.side === "received";
  if (received) requireSeller(actor);
  const p = paging(query);
  const status = TOPUP_STATUSES.includes(query.status) ? query.status : null;
  const rows = await select(
    `SELECT t.id, t.amount, CASE WHEN t.upi_id = '${CASH}' THEN 'CASH' ELSE 'UPI' END AS mode, t.utr, t.upi_id, t.status, t.reason, t.created_at, t.action_at,
            ${NAME_SQL("u", "p")} AS party_name, u.contact AS party_contact, COUNT(*) OVER () AS total_rows
     FROM account_topup t
     INNER JOIN user_master u ON u.id = t.${received ? "buyer_id" : "seller_id"}
     LEFT JOIN user_profile p ON p.user_id = u.id
     WHERE t.${received ? "seller_id" : "buyer_id"} = :id ${status ? "AND t.status = :status" : ""}
     ORDER BY CASE WHEN t.status = 'PENDING' THEN 0 ELSE 1 END, t.created_at DESC, t.id
     OFFSET :offset ROWS FETCH NEXT :limit ROWS ONLY`,
    { id: actor.user.id, status, offset: p.offset, limit: p.limit }
  );
  return ok("Payments", paged(rows.map(({ total_rows, ...row }) => ({ ...row, amount: Number(row.amount) })), rows[0]?.total_rows, p));
};

export const decideTopup = async (body, actor) => {
  requireSeller(actor);
  if (!isUuid(body.id) || typeof body.approve !== "boolean") fail(400, "Payment and decision are required");
  const reason = text(body.reason);
  if (!body.approve && !reason) fail(400, "Reason is required");

  const topup = await sequelize.transaction(async (transaction) => {
    // The status check inside the UPDATE makes a second click or a second tab do nothing
    const [changed] = await account_topup.update(
      { status: body.approve ? "APPROVED" : "REJECTED", reason: body.approve ? null : reason, action_at: new Date() },
      { where: { id: body.id, seller_id: actor.user.id, status: "PENDING" }, transaction }
    );
    if (changed !== 1) fail(409, "This payment is not pending any more. Refresh the list");
    const row = await account_topup.findByPk(body.id, { raw: true, transaction });
    if (body.approve) {
      const buyer = await userModel.findByPk(row.buyer_id, { attributes: ["id", "company_id"], raw: true, transaction });
      await movePoints({
        user: buyer, paise: toPaise(row.amount), description: `Points added, ${row.upi_id === CASH ? "cash slip" : "UPI UTR"} ${row.utr}`,
        by: actor.user.id, receiverId: actor.user.id, transaction,
      });
    }
    return row;
  });
  await logAction({ userId: actor.user.id, tableName: "account_topup", actionType: "UPDATE", recordId: topup.id, newValues: { status: topup.status, amount: topup.amount, reason } });
  return ok(body.approve ? "Payment confirmed and points added" : "Payment rejected");
};

// ---------------------------------------------------------------- GST

/** State (and GST number) the seller bills from, taken from their profile. */
export const getSellerTax = async (sellerId, message, transaction) => {
  const [row] = await select(
    `SELECT p.pk_state_id AS state_id, s.StateName AS state_name, p.gst_no FROM user_profile p
     INNER JOIN State_Master s ON s.StateId = p.pk_state_id WHERE p.user_id = :sellerId`,
    { sellerId }, transaction
  );
  return row ?? fail(400, message);
};

/** Percent of an amount in whole paise; percents have at most 2 decimals. */
const percentOf = (paise, percent) => Math.round((paise * Math.round(percent * 100)) / 10000);

/** Price x quantity plus GST: CGST + SGST when the devices stay in the seller's state, otherwise IGST. */
export const makeBill = (plan, quantity, sellerStateId, shipStateId) => {
  const intra = Number(sellerStateId) === Number(shipStateId);
  const rates = { cgst: intra ? plan.cgst_percent : 0, sgst: intra ? plan.sgst_percent : 0, igst: intra ? 0 : plan.igst_percent };
  const taxable = toPaise(plan.price) * quantity;
  const tax = Object.fromEntries(Object.entries(rates).map(([key, percent]) => [key, percentOf(taxable, percent)]));
  const gst = tax.cgst + tax.sgst + tax.igst;
  const rupees = (paise) => Number(fromPaise(paise));
  return {
    is_intra_state: intra,
    cgst_percent: rates.cgst, sgst_percent: rates.sgst, igst_percent: rates.igst,
    cgst_amount: rupees(tax.cgst), sgst_amount: rupees(tax.sgst), igst_amount: rupees(tax.igst),
    gst_percent: rates.cgst + rates.sgst + rates.igst,
    taxable: rupees(taxable), gst_amount: rupees(gst), total: rupees(taxable + gst),
  };
};

// ---------------------------------------------------------------- device plans

const MONTHS = { MONTHLY: 1, QUARTERLY: 3, HALF_YEARLY: 6, ANNUAL: 12 };
const DAY = 86400000;
/** Calendar day in India as yyyy-mm-dd. */
export const indiaDay = (date = new Date()) => new Date(date.getTime() + 5.5 * 3600000).toISOString().slice(0, 10);

/** First and last day of a plan that starts on `day`; a custom plan has its own fixed dates. */
export const planDates = (plan, day) => {
  if (plan.period === "CUSTOM") return { valid_from: plan.valid_from, valid_to: plan.valid_to };
  const [y, m, d] = day.split("-").map(Number);
  const month = m - 1 + MONTHS[plan.period];
  // 31 Jan + 1 month is the last day of February, not 3 March
  const end = Date.UTC(y, month, Math.min(d, new Date(Date.UTC(y, month + 1, 0)).getUTCDate()));
  return { valid_from: day, valid_to: new Date(end - DAY).toISOString().slice(0, 10) };
};

/** Running plans of a seller. A plan disappears when its make or model is deleted, or its custom dates are over. */
export const planRows = async (sellerId, { orderable = false, transaction } = {}) => {
  const today = indiaDay();
  const rows = await select(
    `SELECT p.plan_id, p.make_id, p.model_id, p.period, p.price, CONVERT(char(10), p.valid_from, 23) AS valid_from,
            CONVERT(char(10), p.valid_to, 23) AS valid_to, mk.device_make_name AS make_name, md.device_model_name AS model_name,
            g.Pk_gst_id AS gst_id, g.HSN_CODE AS hsn_code, g.CGST AS cgst_percent, g.SGST AS sgst_percent, g.IGST AS igst_percent
     FROM account_device_plan p
     INNER JOIN master_device_make mk ON mk.pk_device_make_id = p.make_id AND mk.is_deleted = 0
     INNER JOIN master_device_make_model md ON md.pk_device_model_id = p.model_id AND md.is_deleted = 0
     LEFT JOIN account_device_plan_gst pg ON pg.plan_id = p.plan_id
     LEFT JOIN Master_GST g ON g.Pk_gst_id = pg.gst_id AND g.IsDeleted = 0
     WHERE p.seller_id = :sellerId AND p.is_active = 1 ${orderable ? "AND (p.valid_to IS NULL OR p.valid_to >= :today)" : ""}
     ORDER BY mk.device_make_name, md.device_model_name, CASE p.period WHEN 'MONTHLY' THEN 1 WHEN 'QUARTERLY' THEN 2 WHEN 'HALF_YEARLY' THEN 3 WHEN 'ANNUAL' THEN 4 ELSE 5 END, p.valid_from`,
    { sellerId, today }, transaction
  );
  const taxOf = (row) => {
    if (row.gst_id == null) return { gst_id: null, cgst_percent: null, sgst_percent: null, igst_percent: null };
    const { cgst, sgst, igst } = gstSplit({ CGST: row.cgst_percent, SGST: row.sgst_percent, IGST: row.igst_percent });
    return { gst_id: Number(row.gst_id), cgst_percent: cgst, sgst_percent: sgst, igst_percent: igst };
  };
  return rows.map((row) => ({
    ...row, ...taxOf(row),
    plan_id: Number(row.plan_id), price: Number(row.price), ...planDates(row, today),
    expired: row.period === "CUSTOM" && row.valid_to < today,
  }));
};

/** Devices a user can still send, as a function that gives the count for the model of a plan. */
const loadStock = async (userId) => {
  const rows = await select(
    `SELECT fk_device_make_id AS make_id, fk_device_model_id AS model_id, COUNT(*) AS n FROM portal_device_master
     WHERE user_id = :userId AND is_deleted = 0 AND is_active = 1 GROUP BY fk_device_make_id, fk_device_model_id`,
    { userId }
  );
  return (plan) => Number(rows.find((row) => Number(row.make_id) === plan.make_id && Number(row.model_id) === plan.model_id)?.n ?? 0);
};

export const getMyPlans = async (actor) => {
  requirePlanMaker(actor);
  const [plans, stockOf] = await Promise.all([planRows(actor.user.id), loadStock(actor.user.id)]);
  return ok("Device plans", plans.map((plan) => ({ ...plan, stock: stockOf(plan) })));
};

const closePlan = (planId, sellerId, transaction) => account_device_plan.update(
  { is_active: false, closed_at: new Date() }, { where: { plan_id: planId, seller_id: sellerId, is_active: true }, transaction }
);

export const savePlan = async (body, actor) => {
  requirePlanMaker(actor);
  const { plan_id = null, model_id, period } = body;
  if (plan_id !== null && !Number.isSafeInteger(plan_id)) fail(400, "Plan is not valid");
  if (!MONTHS[period] && period !== "CUSTOM") fail(400, "Select a plan type");
  const model = Number.isSafeInteger(model_id)
    ? await master_device_make_model.findOne({ where: { pk_device_model_id: model_id, is_deleted: false }, raw: true })
    : null;
  if (!model) fail(400, "Select a device model");
  const price = fromPaise(readAmount(body.price));
  const gst = Number.isSafeInteger(body.gst_id) ? await Master_GST.findOne({ where: { Pk_gst_id: body.gst_id, IsDeleted: false }, raw: true }) : null;
  if (!gst) fail(400, "Select a GST rate");
  await getSellerTax(actor.user.id, "Add your state in My Profile first. GST depends on it");

  let dates = { valid_from: null, valid_to: null };
  if (period === "CUSTOM") {
    dates = { valid_from: String(body.valid_from ?? ""), valid_to: String(body.valid_to ?? "") };
    if (!Object.values(dates).every((d) => /^20\d{2}-\d{2}-\d{2}$/.test(d) && isValidDate(d))) fail(400, "Select the From and To dates");
    if (dates.valid_to < dates.valid_from) fail(400, "To date must be on or after the From date");
    if (dates.valid_to < indiaDay()) fail(400, "To date is already over");
  }

  try {
    const row = await sequelize.transaction(async (transaction) => {
      if (plan_id !== null) {
        const [closed] = await closePlan(plan_id, actor.user.id, transaction);
        if (closed !== 1) fail(404, "Plan not found. Refresh the list");
      }
      const plan = await account_device_plan.create({
        seller_id: actor.user.id, make_id: model.fk_device_make_id, model_id, period, ...dates, price, is_active: true, created_at: new Date(),
      }, { transaction });
      await account_device_plan_gst.create({ plan_id: plan.plan_id, gst_id: body.gst_id }, { transaction });
      return plan;
    });
    await logAction({ userId: actor.user.id, tableName: "account_device_plan", actionType: plan_id ? "UPDATE" : "CREATE", recordId: row.plan_id, newValues: { replaces: plan_id, model_id, period, ...dates, price, gst_id: body.gst_id } });
    return ok(plan_id ? "Device plan updated" : "Device plan added");
  } catch (error) {
    if (error instanceof UniqueConstraintError) fail(409, "This model already has this plan. Edit that one");
    throw error;
  }
};

export const deletePlan = async (body, actor) => {
  requirePlanMaker(actor);
  if (!Number.isSafeInteger(body.plan_id)) fail(400, "Plan is required");
  const [closed] = await closePlan(body.plan_id, actor.user.id);
  if (closed !== 1) fail(404, "Plan not found. Refresh the list");
  await logAction({ userId: actor.user.id, tableName: "account_device_plan", actionType: "DELETE", recordId: body.plan_id });
  return ok("Device plan deleted. Orders already placed are not affected");
};

// ---------------------------------------------------------------- device requests

/** Plans of the Manufacturer with the devices available; the order itself goes to the buyer's own seller. */
export const getCatalog = async (actor) => {
  const seller = await requireBuyer(actor);
  const owner = await requirePlanOwner(actor.user);
  // The seller sends the devices; a dealer's customer also sees what the Manufacturer has
  const holders = seller.id === owner.id ? [seller] : [seller, owner];
  const [plans, ...stocks] = await Promise.all([planRows(owner.id, { orderable: true }), ...holders.map((holder) => loadStock(holder.id))]);
  return ok("Device plans", plans.map((plan) => ({
    ...plan, available: holders.map((holder, i) => ({ name: holder.name, qty: stocks[i](plan) })),
  })));
};

/** Checks the plan, quantity and address of an order and works out its bill. */
const prepareOrder = async ({ plan_id, quantity, shipping_id }, actor, seller, transaction) => {
  if (!Number.isInteger(quantity) || quantity < 1 || quantity > MAX_QTY) fail(400, `Quantity must be from 1 to ${MAX_QTY}`);
  const owner = await requirePlanOwner(actor.user);
  const plan = (await planRows(owner.id, { orderable: true, transaction })).find((row) => row.plan_id === plan_id);
  // An edited plan has a new id, so an order can never be placed at an old price
  if (!plan) fail(409, "This plan has changed or is no longer available. Open the form again");
  if (plan.gst_id === null) fail(409, `${owner.name} has not set the GST rate of this plan yet`);
  if (!Number.isSafeInteger(shipping_id)) fail(400, "Select a shipping address");
  const [address] = await findAddresses(actor.user.id, { id: shipping_id, transaction });
  if (!address) fail(400, "Shipping address not found. Select another one");
  const from = await getSellerTax(seller.id, `${seller.name} has not added their state yet, so GST cannot be calculated`, transaction);
  return { plan, address, from, bill: makeBill(plan, quantity, from.state_id, address.pk_state_id) };
};

/** The bill of an order before it is placed. */
export const getOrderBill = async (query, actor) => {
  const seller = await requireBuyer(actor);
  const order = Object.fromEntries(["plan_id", "quantity", "shipping_id"].map((key) => [key, Number(query[key] || NaN)]));
  const { plan, address, from, bill } = await prepareOrder(order, actor, seller);
  return ok("Order bill", { ...bill, hsn_code: plan.hsn_code, seller_state: from.state_name, ship_state: address.state_name });
};

export const addRequest = async (body, actor) => {
  const { plan_id, quantity, shipping_id } = body;
  const seller = await requireBuyer(actor);

  const request = await sequelize.transaction(async (transaction) => {
    const { plan, address, from, bill } = await prepareOrder({ plan_id, quantity, shipping_id }, actor, seller, transaction);
    // The GST rate, the address or the seller's state may have changed since the buyer saw the bill
    if (bill.total !== Number(body.expected_total)) fail(409, `The total is now ${bill.total} points. Check the bill and order again`);
    const total = toPaise(bill.total);
    // One number at a time per server, also with several API processes
    await sequelize.query(
      "EXEC sp_getapplock @Resource = 'account_device_request_no', @LockMode = 'Exclusive', @LockOwner = 'Transaction', @LockTimeout = 10000",
      { transaction }
    );
    const [last] = await select("SELECT ISNULL(MAX(CAST(SUBSTRING(request_no, 4, 17) AS bigint)), 1000) AS n FROM account_device_request", {}, transaction);
    const now = new Date();
    const name = `${plan.make_name} ${plan.model_name}`.slice(0, 255);
    const row = await account_device_request.create({
      request_no: `DR-${Number(last.n) + 1}`, company_id: actor.user.company_id, buyer_id: actor.user.id, seller_id: seller.id,
      plan_id, product_name: name, quantity, rate: plan.price, gst_percent: bill.gst_percent,
      taxable: bill.taxable, gst_amount: bill.gst_amount, total: bill.total,
      status: "PENDING", remarks: text(body.remarks) || null, created_at: now, updated_at: now,
    }, { transaction });
    await account_order_bill.create({
      ...bill, request_id: row.id, shipping_id, hsn_code: plan.hsn_code,
      ship_name: address.OrgName, ship_address: address.Address, ship_city: address.city_name, ship_state_id: address.pk_state_id,
      ship_state: address.state_name, ship_pin: address.PinCode, ship_contact: address.contact_person_name, ship_mobile: address.contact_person_mobile,
      seller_state_id: from.state_id, seller_state: from.state_name, seller_gst_no: from.gst_no,
    }, { transaction });
    await movePoints({
      user: actor.user, paise: -total, description: `Device order ${row.request_no}: ${quantity} x ${name}`.slice(0, 500),
      by: actor.user.id, receiverId: seller.id, transaction,
    });
    return row;
  });
  await logAction({ userId: actor.user.id, tableName: "account_device_request", actionType: "CREATE", recordId: request.id, newValues: { request_no: request.request_no, plan_id, quantity, total: request.total } });
  return { status: 201, message: `Order ${request.request_no} sent to ${seller.name}`, data: { id: request.id, request_no: request.request_no } };
};

/** side = "sent" (my requests) or "received" (requests of my buyers). */
export const getRequests = async (query, actor) => {
  const received = query.side === "received";
  if (received) requireSeller(actor);
  const p = paging(query);
  const statuses = String(query.status ?? "").split(",").filter((status) => REQUEST_STATUSES.includes(status));
  const mine = `q.${received ? "seller_id" : "buyer_id"} = :id`;
  const [rows, countRows] = await Promise.all([select(
    `SELECT q.id, q.request_no, q.product_name, q.quantity, q.dispatched_qty, q.rate, d.period,
            CONVERT(char(10), d.valid_from, 23) AS valid_from, CONVERT(char(10), d.valid_to, 23) AS valid_to,
            b.ship_name, b.ship_address, b.ship_city, b.ship_state, b.ship_pin, b.ship_contact, b.ship_mobile,
            b.seller_state, b.seller_gst_no, b.is_intra_state, b.hsn_code,
            b.cgst_percent, b.sgst_percent, b.igst_percent, b.cgst_amount, b.sgst_amount, b.igst_amount,
            q.taxable, q.gst_amount, q.total, q.refunded, q.status, q.remarks, q.reason, q.created_at, q.updated_at,
            ${NAME_SQL("u", "p")} AS party_name, u.contact AS party_contact, COUNT(*) OVER () AS total_rows
     FROM account_device_request q
     LEFT JOIN account_device_plan d ON d.plan_id = q.product_id
     LEFT JOIN account_order_bill b ON b.request_id = q.id
     INNER JOIN user_master u ON u.id = q.${received ? "buyer_id" : "seller_id"}
     LEFT JOIN user_profile p ON p.user_id = u.id
     WHERE ${mine} ${statuses.length ? "AND q.status IN (:statuses)" : ""}
     ORDER BY CASE WHEN q.status IN ('PENDING','ACCEPTED','PARTIAL') THEN 0 ELSE 1 END, q.created_at DESC, q.id
     OFFSET :offset ROWS FETCH NEXT :limit ROWS ONLY`,
    { id: actor.user.id, statuses, offset: p.offset, limit: p.limit }
  ), select(`SELECT q.status, COUNT(*) AS n FROM account_device_request q WHERE ${mine} GROUP BY q.status`, { id: actor.user.id })]);
  const numbers = ["rate", "taxable", "gst_amount", "total", "refunded", "cgst_percent", "sgst_percent", "igst_percent", "cgst_amount", "sgst_amount", "igst_amount"];
  // All orders by status, whatever the filter is
  const counts = Object.fromEntries(countRows.map((row) => [row.status, Number(row.n)]));
  return ok("Device requests", { counts, ...paged(
    rows.map(({ total_rows, ...row }) => ({ ...row, has_bill: row.ship_name !== null, ...Object.fromEntries(numbers.map((key) => [key, Number(row[key])])) })),
    rows[0]?.total_rows, p
  ) });
};

/** Devices already sent for a request; for the seller of an open request also the stock to choose from. */
export const getRequestDevices = async (query, actor) => {
  if (!isUuid(query.id)) fail(400, "Order is required");
  const request = await account_device_request.findOne({
    where: { id: query.id, [Op.or]: [{ buyer_id: actor.user.id }, { seller_id: actor.user.id }] }, raw: true,
  });
  if (!request) fail(404, "Order not found");
  const sent = await account_device_request_item.findAll({
    where: { request_id: request.id }, attributes: ["device_id", "uid", "imei", "docket_no", "dispatched_at"], order: [["dispatched_at", "ASC"], ["imei", "ASC"]], raw: true,
  });
  const plan = await account_device_plan.findByPk(request.plan_id, { raw: true });
  const isSeller = String(request.seller_id).toLowerCase() === String(actor.user.id).toLowerCase();
  const stock = isSeller && CAN_SEND.includes(request.status)
    ? await portal_device_master.findAll({
      where: stockWhere(request.seller_id, plan), attributes: ["device_id", "uid", "imei", "iccid"], order: [["device_id", "ASC"]], limit: MAX_QTY, raw: true,
    })
    : [];
  // The plan starts with the activation, so a device has a last day only from then on
  const saved = sent.length
    ? await select("SELECT fk_device_id, CONVERT(char(10), next_recharge_date, 23) AS valid_to FROM customer_device_validity WHERE fk_device_id IN (:ids) ORDER BY id", { ids: sent.map((row) => row.device_id) })
    : [];
  const tillOf = new Map(saved.map((row) => [row.fk_device_id, row.valid_to]));
  return ok("Devices", { sent: sent.map((row) => ({ ...row, valid_to: tillOf.get(row.device_id) ?? null })), stock });
};

const stockWhere = (sellerId, plan) => ({
  user_id: sellerId, fk_device_make_id: plan.make_id, fk_device_model_id: plan.model_id, is_active: true, is_deleted: false,
});

/** Locks the request row, so a dispatch and a reject / cancel cannot both happen. */
const lockRequest = async (id, column, userId, transaction) => {
  if (!isUuid(id)) fail(400, "Order is required");
  const [row] = await select(
    `SELECT * FROM account_device_request WITH (UPDLOCK, ROWLOCK) WHERE id = :id AND ${column} = :userId`, { id, userId }, transaction
  );
  if (!row) fail(404, "Order not found");
  return row;
};

export const acceptRequest = async (body, actor) => {
  requireSeller(actor);
  if (!isUuid(body.id)) fail(400, "Order is required");
  const [changed] = await account_device_request.update(
    { status: "ACCEPTED", updated_at: new Date() }, { where: { id: body.id, seller_id: actor.user.id, status: "PENDING" } }
  );
  if (changed !== 1) fail(409, "This order is not pending any more. Refresh the list");
  await logAction({ userId: actor.user.id, tableName: "account_device_request", actionType: "UPDATE", recordId: body.id, newValues: { status: "ACCEPTED" } });
  return ok("Order accepted. Now send the devices");
};

export const dispatchRequest = async (body, actor) => {
  requireSeller(actor);
  const ids = Array.isArray(body.device_ids) ? [...new Set(body.device_ids)] : [];
  if (!ids.length || ids.length > MAX_QTY || !ids.every((n) => Number.isSafeInteger(n) && n > 0)) fail(400, "Select the devices to send");
  const docket_no = text(body.docket_no, 100) || null;

  const result = await sequelize.transaction(async (transaction) => {
    const request = await lockRequest(body.id, "seller_id", actor.user.id, transaction);
    if (request.status === "PENDING") fail(409, "Accept the order first");
    if (!CAN_SEND.includes(request.status)) fail(409, "This order is already closed. Refresh the list");
    const where = stockWhere(request.seller_id, await account_device_plan.findByPk(request.product_id, { raw: true, transaction }));
    const left = request.quantity - request.dispatched_qty;
    if (ids.length > left) fail(400, `Only ${left} more device(s) can be sent for this order`);

    const devices = await portal_device_master.findAll({
      where: { ...where, device_id: { [Op.in]: ids } }, raw: true, transaction,
    });
    if (devices.length !== ids.length) fail(409, "A selected device is no longer in your stock. Refresh and select again");
    const now = new Date();
    for (const device of devices) {
      const [updated] = await portal_device_master.update(
        { assigned_by_user_id: request.seller_id, user_id: request.buyer_id, updated_by: actor.user.id, updated_date: now },
        { where: { ...where, device_id: device.device_id }, transaction }
      );
      if (updated !== 1) fail(409, "A selected device is no longer in your stock. Refresh and select again");
      await linkDeviceWithCustomer(device.device_id, request.seller_id, request.buyer_id, device.company_id, actor.user.id, transaction);
    }
    await account_device_request_item.bulkCreate(devices.map((device) => ({
      request_id: request.id, device_id: device.device_id, uid: device.uid, imei: device.imei, docket_no, dispatched_at: now,
    })), { transaction });
    const dispatched_qty = request.dispatched_qty + ids.length;
    const status = dispatched_qty === request.quantity ? "DISPATCHED" : "PARTIAL";
    await account_device_request.update({ dispatched_qty, status, updated_at: now }, { where: { id: request.id }, transaction });
    return { id: request.id, dispatched_qty, status, left: request.quantity - dispatched_qty };
  });
  await logAction({ userId: actor.user.id, tableName: "account_device_request", actionType: "UPDATE", recordId: result.id, newValues: { ...result, device_ids: ids } });
  return ok(result.left ? `${ids.length} device(s) sent, ${result.left} left` : `${ids.length} device(s) sent, order complete`, result);
};

/** Seller rejects an open request, or the buyer cancels it before it is accepted. Points of unsent devices go back. */
const closeRequest = async (body, actor, bySeller) => {
  const reason = text(body.reason);
  if (bySeller && !reason) fail(400, "Reason is required");
  const result = await sequelize.transaction(async (transaction) => {
    const request = await lockRequest(body.id, bySeller ? "seller_id" : "buyer_id", actor.user.id, transaction);
    if (!OPEN.includes(request.status)) fail(409, "This order is already closed. Refresh the list");
    if (!bySeller && request.status !== "PENDING") fail(409, "The seller has already accepted this order, so only they can close it");
    const total = toPaise(request.total);
    const refund = total - Math.round((total * request.dispatched_qty) / request.quantity);
    const status = !bySeller ? "CANCELLED" : request.dispatched_qty ? "CLOSED" : "REJECTED";
    await account_device_request.update(
      { status, reason: reason || null, refunded: fromPaise(refund), updated_at: new Date() }, { where: { id: request.id }, transaction }
    );
    const buyer = await userModel.findByPk(request.buyer_id, { attributes: ["id", "company_id"], raw: true, transaction });
    const left = request.quantity - request.dispatched_qty;
    await movePoints({
      user: buyer, paise: refund, description: `Refund for ${request.request_no}: ${left} device(s) not sent`,
      by: actor.user.id, receiverId: request.buyer_id, transaction,
    });
    return { id: request.id, status, refunded: Number(fromPaise(refund)) };
  });
  await logAction({ userId: actor.user.id, tableName: "account_device_request", actionType: "UPDATE", recordId: result.id, newValues: { ...result, reason } });
  return ok(`Order closed, ${result.refunded} points returned`, result);
};

export const rejectRequest = (body, actor) => {
  requireSeller(actor);
  return closeRequest(body, actor, true);
};
export const cancelRequest = (body, actor) => closeRequest(body, actor, false);
