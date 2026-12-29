import { markActivated } from "../../utils/activationStart.js";
import { getNowIstStr } from "../../controller/durationController.js";
import { sequelize } from "../../config/db.config.js";
import { customerDeviceValidityModel } from "../../models/customerDeviceValidityModel.js";
import { account_renewal, account_renewal_item } from "../../models/index.js";
import { logAction } from "../../utils/auditLog.js";
import { addDays, daysLeft, GRACE_DAYS } from "../../utils/devicePlan.js";
import { getWalletRole, USER_TYPES } from "../../utils/userType.js";
import { isUuid } from "../../utils/validate.js";
import {
  fail, getSellerTax, indiaDay, makeBill, MAX_QTY, NAME_SQL, ok, paged, paging, planDates, planRows, requireBuyer, requirePlanOwner, requireSeller, select,
} from "./accountService.js";
import { findAddresses } from "./shippingAddressService.js";
import { movePoints, toPaise } from "./walletService.js";

/**
 * Renewal of the devices a customer has. The customer picks devices of one model and one of the Manufacturer's plans
 * for it; points go off the wallet like for an order, and the new last day is saved at once, as nothing has to be sent.
 */

const RECHARGE = 2; // customer_device_validity.current_point_type

const requireCustomer = async (actor) => {
  if (getWalletRole(actor.user.role) !== USER_TYPES.CUSTOMER) fail(403, "Only a customer renews devices");
  return requireBuyer(actor);
};

/** Plan of the newest order a device came to this user with. The plan starts when the device is activated, not when it is sent. */
const ORDER_PLAN_SQL = (device, user) => `
       SELECT TOP (1) p.period, p.valid_from, p.valid_to
       FROM account_device_request_item i
       INNER JOIN account_device_request q ON q.id = i.request_id AND q.buyer_id = ${user}
       INNER JOIN account_device_plan p ON p.plan_id = q.product_id
       WHERE i.device_id = ${device} ORDER BY i.dispatched_at DESC`;

/** A custom plan has fixed days, so it can be over before the device was ever activated. */
const isOrderOver = (plan, today) => plan.period === "CUSTOM" && plan.valid_to < today;

/** Period and days the first activation gives today: the plan its owner paid for with the order. */
export const getActivationPlan = async (device) => {
  const [row] = await select(
    `SELECT o.period, CONVERT(char(10), o.valid_from, 23) AS valid_from, CONVERT(char(10), o.valid_to, 23) AS valid_to
     FROM (${ORDER_PLAN_SQL(":deviceId", ":userId")}) o`,
    { deviceId: device.device_id, userId: device.user_id }
  );
  const today = indiaDay();
  const howTo = "The customer can take a plan in Device Orders > My Devices / Renew, which also activates the device.";
  if (!row) return { error: `This device has no ordered plan. ${howTo}` };
  if (isOrderOver(row, today)) return { error: `The ordered plan is already over. ${howTo}` };
  if (row.period === "CUSTOM" && row.valid_from > today) return { error: `The ordered plan starts only on ${showDay(row.valid_from)}` };
  return { period: row.period, valid_from: today, valid_to: planDates(row, today).valid_to };
};

/**
 * Active devices of a customer with the last day of their plan, saved by activation or renewal; live tracking follows the same day.
 * waiting = the ordered plan is paid but starts only with the activation, so there is nothing to renew yet.
 */
const findDevices = async (userId, { ids = null, transaction } = {}) => {
  const rows = await select(
    `SELECT d.device_id, d.uid, d.imei, d.fk_device_make_id AS make_id, d.fk_device_model_id AS model_id,
            mk.device_make_name AS make_name, md.device_model_name AS model_name, fit.vehicle_no,
            v.id AS validity_id, CONVERT(char(10), v.next_recharge_date, 23) AS saved_till, last_renewal.period AS renewed_period,
            o.period AS order_period, CONVERT(char(10), o.valid_to, 23) AS order_to
     FROM portal_device_master d ${transaction ? "WITH (UPDLOCK, ROWLOCK)" : ""}
     LEFT JOIN master_device_make mk ON mk.pk_device_make_id = d.fk_device_make_id
     LEFT JOIN master_device_make_model md ON md.pk_device_model_id = d.fk_device_model_id
     OUTER APPLY (SELECT TOP (1) cv.id, cv.next_recharge_date FROM customer_device_validity cv WHERE cv.fk_device_id = d.device_id ORDER BY cv.id DESC) v
     OUTER APPLY (${ORDER_PLAN_SQL("d.device_id", ":userId")}
     ) o
     OUTER APPLY (
       SELECT TOP (1) r.period FROM account_renewal_item ri INNER JOIN account_renewal r ON r.id = ri.renewal_id
       WHERE ri.device_id = d.device_id AND r.buyer_id = :userId ORDER BY r.created_at DESC
     ) last_renewal
     OUTER APPLY (
       SELECT TOP (1) ar.vehicle_no FROM device_activation_request ar
       WHERE ar.fk_device_id = d.device_id AND NULLIF(LTRIM(RTRIM(ar.vehicle_no)), '') IS NOT NULL ORDER BY ar.id DESC
     ) fit
     WHERE d.user_id = :userId AND d.is_deleted = 0 AND d.is_active = 1 ${ids ? "AND d.device_id IN (:ids)" : ""}`,
    { userId, ids }, transaction
  );
  const today = indiaDay();
  return rows.map(({ saved_till, renewed_period, order_period, order_to, ...row }) => {
    const waiting = !saved_till && order_period !== null && !isOrderOver({ period: order_period, valid_to: order_to }, today);
    return { ...row, period: renewed_period ?? order_period, valid_to: saved_till, days_left: daysLeft(saved_till, today), waiting };
  });
};

const showDay = (day) => day.split("-").reverse().join("/");

/** Days a plan adds to a device: from the day after its running plan, so early renewal loses nothing, else from today. */
export const renewalDates = (plan, validTo, today = indiaDay()) => {
  const start = validTo && validTo >= today ? addDays(validTo, 1) : today;
  if (plan.period !== "CUSTOM") return planDates(plan, start);
  // A custom plan ends on a fixed day; the device must not pay for days it already has, nor get a gap
  if (plan.valid_to < start) return { error: `Ends on ${showDay(plan.valid_to)}, but the device is already valid till ${showDay(validTo)}` };
  if (plan.valid_from > start) return { error: `Starts only on ${showDay(plan.valid_from)}` };
  return { valid_from: start, valid_to: plan.valid_to };
};

const readIds = (value) => {
  const ids = Array.isArray(value) ? [...new Set(value)] : [];
  if (!ids.length || ids.length > MAX_QTY || !ids.every((n) => Number.isSafeInteger(n) && n > 0)) fail(400, "Select the devices to renew");
  return ids;
};

/** Devices, plans of their model and both states: everything a renewal is worked out from. */
const prepare = async (deviceIds, actor, seller, transaction) => {
  const devices = await findDevices(actor.user.id, { ids: deviceIds, transaction });
  if (devices.length !== deviceIds.length) fail(409, "A selected device is no longer yours. Refresh the list");
  const waiting = devices.find((device) => device.waiting);
  if (waiting) fail(409, `Device ${waiting.imei} is not activated yet. Its plan starts when it is fitted and activated`);
  if (new Set(devices.map((device) => device.model_id)).size > 1) fail(400, "Select devices of one model at a time");
  const owner = await requirePlanOwner(actor.user);
  const plans = (await planRows(owner.id, { orderable: true, transaction })).filter((plan) => plan.model_id === devices[0].model_id);
  const from = await getSellerTax(seller.id, `${seller.name} has not added their state yet, so GST cannot be calculated`, transaction);
  // Nothing is shipped: the customer's state is that of the default shipping address, else of the profile
  const [address] = await findAddresses(actor.user.id, { transaction });
  const to = address
    ? { state_id: address.pk_state_id, state_name: address.state_name }
    : await getSellerTax(actor.user.id, "Add a shipping address or your state in My Profile first. GST depends on it", transaction);
  return { devices, plans, from, to };
};

/** What one plan means for the devices: new days, bill, or the reason it cannot be used. */
const makeOption = (plan, { devices, from, to }) => {
  const dates = devices.map((device) => ({ device_id: device.device_id, ...renewalDates(plan, device.valid_to) }));
  const error = plan.gst_id === null ? "The manufacturer has not set the GST rate of this plan yet" : dates.find((row) => row.error)?.error ?? null;
  const option = { plan_id: plan.plan_id, period: plan.period, price: plan.price, error };
  if (error) return { ...option, devices: [], bill: null };
  return {
    ...option, devices: dates,
    bill: { ...makeBill(plan, devices.length, from.state_id, to.state_id), hsn_code: plan.hsn_code, seller_state: from.state_name, ship_state: to.state_name },
  };
};

export const getRenewDevices = async (actor) => {
  await requireCustomer(actor);
  const devices = await findDevices(actor.user.id);
  // Soonest to end first; devices without any plan last
  devices.sort((a, b) => (a.days_left ?? Infinity) - (b.days_left ?? Infinity) || a.device_id - b.device_id);
  return ok("Devices", { grace_days: GRACE_DAYS, devices: devices.map(({ validity_id, ...device }) => device) });
};

/** Every running plan of the Manufacturer for the chosen devices, with the new last days and the bill. */
export const getRenewOptions = async (body, actor) => {
  const seller = await requireCustomer(actor);
  const order = await prepare(readIds(body.device_ids), actor, seller);
  return ok("Renewal plans", order.plans.map((plan) => makeOption(plan, order)));
};

/** Saves the new last day in the row that activation and live tracking use. */
const saveValidity = async (devices, dates, transaction) => {
  const today = indiaDay();
  const values = { current_point_type: RECHARGE, customer_recharge_date: today, last_update_time: today };
  const tillOf = new Map(dates.map((row) => [row.device_id, row.valid_to]));
  const saved = devices.filter((device) => device.validity_id !== null);
  for (const till of new Set(saved.map((device) => tillOf.get(device.device_id)))) {
    const ids = saved.filter((device) => tillOf.get(device.device_id) === till).map((device) => device.validity_id);
    await customerDeviceValidityModel.update({ ...values, next_recharge_date: till }, { where: { id: ids }, transaction });
  }
  await customerDeviceValidityModel.bulkCreate(
    devices.filter((device) => device.validity_id === null)
      .map((device) => ({ ...values, fk_device_id: device.device_id, next_recharge_date: tillOf.get(device.device_id), creation_time: today })),
    { transaction }
  );
  // A device never activated before starts now
  await markActivated(devices.filter((device) => device.valid_to === null).map((device) => device.device_id), getNowIstStr(), transaction);
};

/** body.devices = [{ device_id, valid_to }] with the new last days the customer saw; a repeated click no longer matches them. */
export const renew = async (body, actor) => {
  const seller = await requireCustomer(actor);
  const seen = new Map((Array.isArray(body.devices) ? body.devices : []).map((row) => [row?.device_id, row?.valid_to]));
  const ids = readIds([...seen.keys()]);

  const row = await sequelize.transaction(async (transaction) => {
    const order = await prepare(ids, actor, seller, transaction);
    const plan = order.plans.find((p) => p.plan_id === body.plan_id);
    // An edited plan has a new id, so nobody can renew at an old price
    if (!plan) fail(409, "This plan has changed or is no longer available. Open the form again");
    const { devices: dates, bill, error } = makeOption(plan, order);
    if (error) fail(409, error);
    if (dates.some((date) => date.valid_to !== seen.get(date.device_id))) fail(409, "The validity of a device has changed. Refresh and check again");
    if (bill.total !== Number(body.expected_total)) fail(409, `The total is now ${bill.total} points. Check the bill and renew again`);

    await sequelize.query(
      "EXEC sp_getapplock @Resource = 'account_renewal_no', @LockMode = 'Exclusive', @LockOwner = 'Transaction', @LockTimeout = 10000",
      { transaction }
    );
    const [last] = await select("SELECT ISNULL(MAX(CAST(SUBSTRING(renewal_no, 4, 17) AS bigint)), 1000) AS n FROM account_renewal", {}, transaction);
    const name = `${plan.make_name} ${plan.model_name}`.slice(0, 255);
    const { ship_state, ...money } = bill;
    const renewal = await account_renewal.create({
      ...money, renewal_no: `RN-${Number(last.n) + 1}`, company_id: actor.user.company_id, buyer_id: actor.user.id, seller_id: seller.id,
      plan_id: plan.plan_id, period: plan.period, product_name: name, quantity: ids.length, rate: plan.price,
      seller_state_id: order.from.state_id, seller_gst_no: order.from.gst_no, buyer_state_id: order.to.state_id, buyer_state: ship_state,
      created_at: new Date(),
    }, { transaction });
    await account_renewal_item.bulkCreate(dates.map((date) => {
      const device = order.devices.find((d) => d.device_id === date.device_id);
      return { ...date, renewal_id: renewal.id, uid: device.uid, imei: device.imei, old_valid_to: device.valid_to };
    }), { transaction });
    await saveValidity(order.devices, dates, transaction);
    await movePoints({
      user: actor.user, paise: -toPaise(bill.total), description: `Renewal ${renewal.renewal_no}: ${ids.length} x ${name}`.slice(0, 500),
      by: actor.user.id, receiverId: seller.id, transaction,
    });
    return renewal;
  });
  await logAction({ userId: actor.user.id, tableName: "account_renewal", actionType: "CREATE", recordId: row.id, newValues: { renewal_no: row.renewal_no, plan_id: body.plan_id, devices: body.devices, total: row.total } });
  return { status: 201, message: `${ids.length} device(s) renewed`, data: { id: row.id, renewal_no: row.renewal_no } };
};

/** side = "sent" (my renewals) or "received" (renewals of my customers). */
export const getRenewals = async (query, actor) => {
  const received = query.side === "received";
  if (received) requireSeller(actor);
  const p = paging(query);
  const rows = await select(
    `SELECT r.id, r.renewal_no, r.product_name, r.period, r.quantity, r.rate, r.hsn_code, r.seller_state, r.buyer_state AS ship_state, r.seller_gst_no,
            r.is_intra_state, r.cgst_percent, r.sgst_percent, r.igst_percent, r.cgst_amount, r.sgst_amount, r.igst_amount,
            r.taxable, r.gst_amount, r.total, r.created_at, ${NAME_SQL("u", "p")} AS party_name, COUNT(*) OVER () AS total_rows
     FROM account_renewal r
     INNER JOIN user_master u ON u.id = r.${received ? "buyer_id" : "seller_id"}
     LEFT JOIN user_profile p ON p.user_id = u.id
     WHERE r.${received ? "seller_id" : "buyer_id"} = :id
     ORDER BY r.created_at DESC, r.id OFFSET :offset ROWS FETCH NEXT :limit ROWS ONLY`,
    { id: actor.user.id, offset: p.offset, limit: p.limit }
  );
  const numbers = ["rate", "cgst_percent", "sgst_percent", "igst_percent", "cgst_amount", "sgst_amount", "igst_amount", "taxable", "gst_amount", "total"];
  return ok("Renewals", paged(
    rows.map(({ total_rows, ...row }) => ({ ...row, ...Object.fromEntries(numbers.map((key) => [key, Number(row[key])])) })),
    rows[0]?.total_rows, p
  ));
};

export const getRenewalDevices = async (query, actor) => {
  if (!isUuid(query.id)) fail(400, "Renewal is required");
  const rows = await select(
    `SELECT i.device_id, i.uid, i.imei, CONVERT(char(10), i.old_valid_to, 23) AS old_valid_to,
            CONVERT(char(10), i.valid_from, 23) AS valid_from, CONVERT(char(10), i.valid_to, 23) AS valid_to
     FROM account_renewal_item i INNER JOIN account_renewal r ON r.id = i.renewal_id
     WHERE r.id = :id AND (r.buyer_id = :userId OR r.seller_id = :userId) ORDER BY i.imei`,
    { id: query.id, userId: actor.user.id }
  );
  if (!rows.length) fail(404, "Renewal not found");
  return ok("Devices", rows);
};
