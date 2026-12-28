import { Op } from "sequelize";
import { sequelize } from "../../config/db.config.js";
import { district_master, Shipping_Address, State_Master } from "../../models/index.js";
import { logAction } from "../../utils/auditLog.js";
import { isValidMobile, isWalletBuyer } from "../../utils/userType.js";
import { AccountError } from "./walletService.js";

/** Shipping Address Master: the places a buyer gets devices sent to. Everybody sees and changes only their own. */

const fail = (status, message) => { throw new AccountError(status, message); };
const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
const FIELDS = [
  ["OrgName", "Name", 255, true], ["Address", "Address", 500, true], ["PinCode", "Pincode", 20, true],
  ["contact_person_name", "Contact person", 255, true], ["contact_person_mobile", "Mobile number", 50, true],
  ["contact_person_email", "Email", 255, false],
];

const requireBuyer = (actor) => {
  if (!isWalletBuyer(actor.user.role)) fail(403, "Only a buyer of devices has shipping addresses");
};

const readAddress = async (body) => {
  const values = {};
  for (const [key, label, max, required] of FIELDS) {
    const value = String(body[key] ?? "").trim();
    if (required && !value) fail(400, `${label} is required`);
    if (value.length > max) fail(400, `${label} must be at most ${max} characters`);
    values[key] = value;
  }
  if (!/^[1-9]\d{5}$/.test(values.PinCode)) fail(400, "Enter a valid 6-digit pincode");
  if (!isValidMobile(values.contact_person_mobile)) fail(400, "Enter a valid 10-digit mobile number");
  if (values.contact_person_email && !EMAIL_RE.test(values.contact_person_email)) fail(400, "Enter a valid email");

  const [stateId, cityId] = [Number(body.pk_state_id), Number(body.pk_city_id)];
  const isId = (n) => Number.isSafeInteger(n) && n > 0;
  if (!isId(stateId) || !(await State_Master.findOne({ where: { StateId: stateId, IsDeleted: 0 }, raw: true }))) fail(400, "Select a state");
  if (!isId(cityId) || !(await district_master.findOne({ where: { district_id: cityId, pk_state_id: stateId }, raw: true }))) {
    fail(400, "Select a city of this state");
  }
  return { ...values, pk_state_id: stateId, pk_city_id: cityId };
};

/** Addresses with the state and city names; the default one first. */
export const findAddresses = async (userId, { id = null, transaction } = {}) => {
  const rows = await Shipping_Address.findAll({
    where: { user_id: userId, IsDeleted: 0, ...(id === null ? {} : { ShipingId: id }) },
    order: [["isDefault", "DESC"], ["ShipingId", "DESC"]], raw: true, transaction,
  });
  if (!rows.length) return [];
  const [states, cities] = await Promise.all([
    State_Master.findAll({ where: { StateId: rows.map((r) => r.pk_state_id) }, raw: true, transaction }),
    district_master.findAll({ where: { district_id: rows.map((r) => r.pk_city_id) }, raw: true, transaction }),
  ]);
  return rows.map(({ user_id, company_id, IsDeleted, deleted_date, ...row }) => ({
    ...row,
    ShipingId: Number(row.ShipingId),
    state_name: states.find((s) => s.StateId === row.pk_state_id)?.StateName ?? "",
    city_name: cities.find((c) => c.district_id === row.pk_city_id)?.district_name ?? "",
  }));
};

export const getShippingAddresses = async (actor) => {
  requireBuyer(actor);
  return { status: 200, message: "Shipping addresses", data: await findAddresses(actor.user.id) };
};

/** One change at a time per user, so there is always exactly one default address. */
const inUserLock = (userId, work) => sequelize.transaction(async (transaction) => {
  await sequelize.query(
    "EXEC sp_getapplock @Resource = :name, @LockMode = 'Exclusive', @LockOwner = 'Transaction', @LockTimeout = 10000",
    { replacements: { name: `shipping_address_${String(userId).toLowerCase()}` }, transaction }
  );
  return work(transaction);
});

const readId = (value) => (Number.isSafeInteger(value) && value > 0 ? value : fail(400, "Address is not valid"));

export const saveShippingAddress = async (body, actor) => {
  requireBuyer(actor);
  const id = body.ShipingId == null ? null : readId(body.ShipingId);
  const values = await readAddress(body);
  const mine = { user_id: actor.user.id, IsDeleted: 0 };
  const now = new Date();

  const savedId = await inUserLock(actor.user.id, async (transaction) => {
    const current = await Shipping_Address.findOne({ where: { ...mine, isDefault: true }, raw: true, transaction });
    // The first address is the default one; the default changes only by choosing another address
    const isDefault = body.isDefault === true || !current || Number(current.ShipingId) === id;
    if (isDefault) await Shipping_Address.update({ isDefault: false }, { where: mine, transaction });
    if (id === null) {
      const row = await Shipping_Address.create(
        { ...values, ...mine, company_id: actor.user.company_id, isDefault, created_date: now }, { transaction }
      );
      return Number(row.ShipingId);
    }
    const [updated] = await Shipping_Address.update({ ...values, isDefault, updated_date: now }, { where: { ...mine, ShipingId: id }, transaction });
    if (updated !== 1) fail(404, "Address not found. Refresh the list");
    return id;
  });
  await logAction({ userId: actor.user.id, tableName: "Shipping_Address", actionType: id ? "UPDATE" : "CREATE", recordId: savedId, newValues: values });
  return { status: 200, message: id ? "Shipping address updated" : "Shipping address added", data: { ShipingId: savedId } };
};

export const deleteShippingAddress = async (body, actor) => {
  requireBuyer(actor);
  const id = readId(body.ShipingId);
  const mine = { user_id: actor.user.id, IsDeleted: 0 };
  await inUserLock(actor.user.id, async (transaction) => {
    const row = await Shipping_Address.findOne({ where: { ...mine, ShipingId: id }, transaction });
    if (!row) fail(404, "Address not found. Refresh the list");
    const wasDefault = row.isDefault;
    await row.update({ IsDeleted: 1, isDefault: false, deleted_date: new Date() }, { transaction });
    if (!wasDefault) return;
    const next = await Shipping_Address.findOne({ where: { ...mine, ShipingId: { [Op.ne]: id } }, order: [["ShipingId", "DESC"]], transaction });
    if (next) await next.update({ isDefault: true }, { transaction });
  });
  await logAction({ userId: actor.user.id, tableName: "Shipping_Address", actionType: "DELETE", recordId: id });
  return { status: 200, message: "Shipping address deleted. Orders already placed keep it", data: null };
};
