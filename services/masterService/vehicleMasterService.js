import { Op } from "sequelize";
import { sequelize } from "../../config/db.config.js";
import { master_vehicle, State_Master, userModel } from "../../models/index.js";
import { asFitmentOwner, asOwner, resolveAccessibleUserIds } from "../../middleware/portalAuth.js";
import { getActor } from "../../utils/helper.js";
import { getOwnerId } from "../../utils/userType.js";
import { isUuid } from "../../utils/validate.js";
import { syncOverspeedAlert } from "../alertService/alertSettingService.js";

const FUEL_TYPES = ["PETROL", "DIESEL", "CNG", "LPG", "ELECTRIC", "PETROL/CNG", "PETROL/LPG", "HYBRID"];
const MONTHS = { JAN: 1, FEB: 2, MAR: 3, APR: 4, MAY: 5, JUN: 6, JUL: 7, AUG: 8, SEP: 9, OCT: 10, NOV: 11, DEC: 12 };

const clean = (v) => (v === undefined || v === null ? "" : String(v).trim());
const upperNoSpace = (v) => clean(v).replace(/[\s-]/g, "").toUpperCase();
const orNull = (v) => clean(v) || null;

/** Normalises yyyy-mm-dd, dd-mm-yyyy or dd-Mon-yyyy (RC API format) to yyyy-mm-dd; returns null if invalid. */
export const toDateOnly = (val) => {
  const s = clean(val);
  if (!s) return null;
  let y, m, d;
  let match;
  if ((match = s.match(/^(\d{4})-(\d{2})-(\d{2})/))) [, y, m, d] = match.map(Number);
  else if ((match = s.match(/^(\d{2})[-/](\d{2})[-/](\d{4})$/))) [, d, m, y] = match.map(Number);
  else if ((match = s.match(/^(\d{1,2})-([A-Za-z]{3})-(\d{4})$/))) {
    d = Number(match[1]);
    m = MONTHS[match[2].toUpperCase()];
    y = Number(match[3]);
  } else return null;
  const dt = new Date(Date.UTC(y, m - 1, d));
  if (!m || dt.getUTCFullYear() !== y || dt.getUTCMonth() !== m - 1 || dt.getUTCDate() !== d) return null;
  return `${String(y).padStart(4, "0")}-${String(m).padStart(2, "0")}-${String(d).padStart(2, "0")}`;
};

/** Builds a clean record from the request body and validates it. Returns `{ error }` or `{ data }`. */
const buildRecord = (dto) => {
  const data = {
    reg_no: upperNoSpace(dto.reg_no),
    vehicle_class: clean(dto.vehicle_class),
    chassis_no: upperNoSpace(dto.chassis_no),
    engine_no: upperNoSpace(dto.engine_no),
    manufacturer_name: clean(dto.manufacturer_name),
    model: clean(dto.model),
    fuel_type: clean(dto.fuel_type).toUpperCase(),
    vehicle_colour: orNull(dto.vehicle_colour),
    reg_date: toDateOnly(dto.reg_date),
    fk_state_id: Number(dto.fk_state_id) > 0 ? Number(dto.fk_state_id) : null,
    is_commercial: dto.is_commercial === true || dto.is_commercial === "true" || dto.is_commercial === 1,
    overspeed_limit: clean(dto.overspeed_limit) ? Number(dto.overspeed_limit) : null,

    owner_name: clean(dto.owner_name),
    owner_father_name: orNull(dto.owner_father_name),
    owner_mobile: orNull(dto.owner_mobile),
    owner_address: orNull(dto.owner_address),

    rc_expiry_date: toDateOnly(dto.rc_expiry_date),
    tax_upto: toDateOnly(dto.tax_upto),
    insurance_company: orNull(dto.insurance_company),
    insurance_policy_no: orNull(dto.insurance_policy_no),
    insurance_upto: toDateOnly(dto.insurance_upto),
    pucc_upto: toDateOnly(dto.pucc_upto),
    fitness_upto: toDateOnly(dto.fitness_upto),
    permit_upto: toDateOnly(dto.permit_upto),
  };
  data.rto_code = data.reg_no.match(/^[A-Z]{2}\d{1,2}/)?.[0] ?? null;

  const required = {
    reg_no: "Registration number",
    vehicle_class: "Vehicle class",
    chassis_no: "Chassis number",
    engine_no: "Engine number",
    manufacturer_name: "Manufacturer",
    model: "Model",
    fuel_type: "Fuel type",
    reg_date: "Registration date",
    fk_state_id: "State",
    owner_name: "Owner name",
    rc_expiry_date: "RC expiry date",
    insurance_upto: "Insurance valid upto",
  };
  if (data.is_commercial) {
    required.fitness_upto = "Fitness valid upto";
    required.permit_upto = "Permit valid upto";
  }
  const missing = Object.entries(required).filter(([k]) => !data[k]).map(([, label]) => label);
  if (missing.length) return { error: `Required (or invalid): ${missing.join(", ")}` };

  // Indian plates (AB12CD1234) and BH-series (22BH1234AB)
  if (!/^[A-Z]{2}\d{1,2}[A-Z]{0,3}\d{4}$/.test(data.reg_no) && !/^\d{2}BH\d{4}[A-Z]{1,2}$/.test(data.reg_no)) {
    return { error: "Invalid registration number format" };
  }
  if (!/^[A-Z0-9]{5,30}$/.test(data.chassis_no)) return { error: "Invalid chassis number" };
  if (!/^[A-Z0-9]{5,30}$/.test(data.engine_no)) return { error: "Invalid engine number" };
  if (!FUEL_TYPES.includes(data.fuel_type)) return { error: `Fuel type must be one of: ${FUEL_TYPES.join(", ")}` };
  if (data.owner_mobile && !/^[6-9]\d{9}$/.test(data.owner_mobile)) return { error: "Invalid owner mobile number" };

  const limit = data.overspeed_limit;
  if (limit !== null && !(Number.isInteger(limit) && limit >= 1 && limit <= 200)) {
    return { error: "Overspeed limit must be a whole number from 1 to 200 km/h" };
  }

  const today = new Date().toISOString().slice(0, 10);
  if (data.reg_date > today) return { error: "Registration date cannot be in the future" };
  if (data.rc_expiry_date < data.reg_date) return { error: "RC expiry date must be after registration date" };

  // Permits only apply to commercial vehicles
  if (!data.is_commercial) data.permit_upto = null;
  return { data };
};

/** Returns the customer id when it is a live user of the actor's company that the actor may manage, else null. */
export const allowedCustomer = async (actor, userId) => {
  const id = clean(userId);
  if (!isUuid(id)) return null;
  const allowed = await resolveAccessibleUserIds(actor, id);
  if (!allowed?.length) return null;
  const user = await userModel.findOne({
    where: { id: allowed[0], company_id: actor.companyId, is_deleted: false },
    attributes: ["id"],
    raw: true,
  });
  return user?.id ?? null;
};

/** True when this user is Staff working for its Manufacturer: its records belong to customers, so list them by creator. */
export const isStaffForOwner = async (userId) => {
  const user = (await getActor(userId))?.user;
  return !!user && (await getOwnerId(user)) !== user.id;
};

/** Where-clause for one vehicle the actor may see: own company, and for non-admins only their own customers. */
const scopedWhere = async (actor, pk) => {
  const where = { pk_vehicle_id: pk, company_id: actor.companyId, is_deleted: false };
  if (!actor.isAdmin) where.user_id = { [Op.in]: (await resolveAccessibleUserIds(asOwner(actor))) ?? [] };
  return where;
};

/** True when the id is a live State_Master row. */
const stateExists = async (stateId) =>
  !!(await State_Master.findOne({ where: { StateId: stateId, IsDeleted: 0 }, attributes: ["StateId"], raw: true }));

/** Adds `state_name` to each vehicle row (for the list / edit form). */
const withStateNames = async (rows) => {
  const ids = [...new Set(rows.map((r) => r.fk_state_id).filter(Boolean))];
  const states = ids.length
    ? await State_Master.findAll({ where: { StateId: { [Op.in]: ids } }, attributes: ["StateId", "StateName"], raw: true })
    : [];
  const names = new Map(states.map((s) => [s.StateId, s.StateName]));
  return rows.map((r) => ({ ...r, state_name: names.get(r.fk_state_id) ?? null }));
};

/** A live vehicle of this customer with this registration number (used by Fitment). */
export const findCustomerVehicle = (companyId, userId, regNo) =>
  master_vehicle.findOne({
    where: { company_id: companyId, user_id: userId, reg_no: upperNoSpace(regNo), is_deleted: false },
    raw: true,
  });

/** Finds a live duplicate on reg/chassis/engine inside the company, excluding `excludeId`. */
const findDuplicate = async (companyId, data, excludeId = null) => {
  const where = {
    company_id: companyId,
    is_deleted: false,
    [Op.or]: [{ reg_no: data.reg_no }, { chassis_no: data.chassis_no }, { engine_no: data.engine_no }],
  };
  if (excludeId) where.pk_vehicle_id = { [Op.ne]: excludeId };
  const dup = await master_vehicle.findOne({ where, raw: true });
  if (!dup) return null;
  if (dup.reg_no === data.reg_no) return "A vehicle with this registration number already exists";
  if (dup.chassis_no === data.chassis_no) return "A vehicle with this chassis number already exists";
  return "A vehicle with this engine number already exists";
};

export const getVehicleList = async (actor, { user_id, searchText = "", pageNumber = 1, pageSize = 500 } = {}) => {
  // A Technician reads the customer's vehicles for the fitment form
  const isTechnician = actor.fitmentOwnerId !== actor.userId;
  const customer = await allowedCustomer(isTechnician ? asFitmentOwner(actor) : asOwner(actor), user_id);
  if (!customer) return { status: 400, message: "Please select Customer first" };
  const where = { company_id: actor.companyId, is_deleted: false };
  if (await isStaffForOwner(customer)) where[Op.and] = [{ [Op.or]: [{ user_id: customer }, { CreatedBy: customer }] }];
  else where.user_id = customer;
  const q = clean(searchText);
  if (q) {
    const like = { [Op.like]: `%${q}%` };
    const states = await State_Master.findAll({ where: { StateName: like }, attributes: ["StateId"], raw: true });
    where[Op.or] = [
      ...["reg_no", "chassis_no", "engine_no", "owner_name", "manufacturer_name", "model", "vehicle_class", "fuel_type"]
        .map((col) => ({ [col]: like })),
      { fk_state_id: { [Op.in]: states.map((s) => s.StateId) } },
    ];
  }
  const page = Math.max(1, Number(pageNumber) || 1);
  const limit = Math.max(1, Math.min(1000, Number(pageSize) || 500));
  const { count, rows } = await master_vehicle.findAndCountAll({
    where,
    order: [["CreatedDate", "DESC"], ["pk_vehicle_id", "DESC"]],
    offset: (page - 1) * limit,
    limit,
    raw: true,
  });
  return { status: 200, message: "Vehicles fetched successfully", data: { data: await withStateNames(rows), totalCount: count, pageNumber: page, pageSize: limit } };
};

export const getVehicleById = async (actor, id) => {
  const pk = Number(id);
  if (!pk || pk <= 0) return { status: 400, message: "Invalid pk_vehicle_id" };
  const row = await master_vehicle.findOne({ where: await scopedWhere(actor, pk), raw: true });
  if (!row) return { status: 404, message: "Vehicle not found" };
  const [withState] = await withStateNames([row]);
  return { status: 200, message: "Vehicle fetched successfully", data: withState };
};

export const addVehicle = async (dto, actor) => {
  const customer = await allowedCustomer(asOwner(actor), dto.user_id);
  if (!customer) return { status: 400, message: "Please select Customer first" };
  const { error, data } = buildRecord(dto);
  if (error) return { status: 400, message: error };
  if (!(await stateExists(data.fk_state_id))) return { status: 400, message: "Invalid State" };
  const dup = await findDuplicate(actor.companyId, data);
  if (dup) return { status: 409, message: dup };

  const now = new Date();
  const row = await sequelize.transaction(async (transaction) => {
    const created = await master_vehicle.create({
      ...data,
      company_id: actor.companyId,
      user_id: customer,
      CreatedBy: actor.userId || null,
      UpdatedBy: actor.userId || null,
      CreatedDate: now,
      UpdatedDate: now,
      is_deleted: false,
    }, { transaction });
    if (data.overspeed_limit) {
      await syncOverspeedAlert({ userId: customer, regNos: [data.reg_no], actorId: actor.userId, transaction });
    }
    return created;
  });
  return { status: 201, message: "Vehicle added successfully", data: row };
};

export const updateVehicle = async (dto, actor) => {
  const pk = Number(dto.pk_vehicle_id);
  if (!pk || pk <= 0) return { status: 400, message: "Invalid pk_vehicle_id" };
  const existing = await master_vehicle.findOne({ where: await scopedWhere(actor, pk) });
  if (!existing) return { status: 404, message: "Vehicle not found" };

  const { error, data } = buildRecord(dto);
  if (error) return { status: 400, message: error };
  if (!(await stateExists(data.fk_state_id))) return { status: 400, message: "Invalid State" };
  const dup = await findDuplicate(actor.companyId, data, pk);
  if (dup) return { status: 409, message: dup };

  const oldRegNo = existing.reg_no;
  // Only a new limit or number touches the alert, so other edits keep what the customer chose
  const alertChanged = oldRegNo !== data.reg_no || (existing.overspeed_limit ?? null) !== data.overspeed_limit;
  await sequelize.transaction(async (transaction) => {
    await existing.update({ ...data, UpdatedBy: actor.userId || null, UpdatedDate: new Date() }, { transaction });
    if (alertChanged) {
      await syncOverspeedAlert({ userId: existing.user_id, regNos: [oldRegNo, data.reg_no], actorId: actor.userId, transaction });
    }
  });
  return { status: 200, message: "Vehicle updated successfully", data: existing };
};

export const deleteVehicle = async ({ pk_vehicle_id }, actor) => {
  const pk = Number(pk_vehicle_id);
  if (!pk || pk <= 0) return { status: 400, message: "Invalid pk_vehicle_id" };
  const existing = await master_vehicle.findOne({ where: await scopedWhere(actor, pk) });
  if (!existing) return { status: 404, message: "Vehicle not found" };
  await sequelize.transaction(async (transaction) => {
    await existing.update({ is_deleted: true, UpdatedBy: actor.userId || null, UpdatedDate: new Date() }, { transaction });
    if (existing.overspeed_limit) {
      await syncOverspeedAlert({ userId: existing.user_id, regNos: [existing.reg_no], actorId: actor.userId, transaction });
    }
  });
  return { status: 200, message: "Vehicle deleted successfully" };
};
