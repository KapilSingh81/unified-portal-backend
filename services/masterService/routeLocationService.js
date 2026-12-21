import { Op } from "sequelize";
import { route_location_master, route_stop_type_master } from "../../models/master/routeLocationModel.js";
import { route_geofence_master } from "../../models/master/routeGeoFenceModel.js";
import { route_master, route_stop_mapping } from "../../models/master/routeMasterModel.js";
import { State_Master } from "../../models/master/stateModel.js";
import { district_master } from "../../models/master/districtModel.js";
import {
  clean, orNull, toBool, toId, isLat, isLon, likePattern, paging, resolveCustomer, customerWhere,
  auditCreate, auditUpdate, auditDelete, notDeletedExcept, NO_CUSTOMER,
} from "./routeCommonService.js";

/* Registration > Add Location (old Stop_Master: Add_Stop_V2, Search_Stop_v2, proc_StopTypeList,
   GetStopListViaStopType, UpdateStopGeoData). */

/** Stop types: global ones plus the actor company's own (old proc_StopTypeList). */
export const getStopTypes = async (actor) => {
  const rows = await route_stop_type_master.findAll({
    where: { is_deleted: false, is_active: true, [Op.or]: [{ company_id: null }, { company_id: actor.companyId }] },
    attributes: ["pk_stop_type_id", "stop_type_name"],
    order: [["stop_type_name", "ASC"]],
    raw: true,
  });
  return { status: 200, message: "Stop types fetched successfully", data: rows };
};

const stopTypeExists = async (actor, id) =>
  !!(await route_stop_type_master.findOne({
    where: { pk_stop_type_id: id, is_deleted: false, [Op.or]: [{ company_id: null }, { company_id: actor.companyId }] },
    attributes: ["pk_stop_type_id"],
    raw: true,
  }));

/** Builds and validates a location record. Returns `{ error }` or `{ data }`. */
const buildLocation = (dto) => {
  const data = {
    location_name: clean(dto.location_name),
    location_name_alt: orNull(dto.location_name_alt),
    location_no: orNull(dto.location_no),
    latitude: Number(dto.latitude),
    longitude: Number(dto.longitude),
    fk_stop_type_id: toId(dto.fk_stop_type_id),
    fk_state_id: toId(dto.fk_state_id),
    fk_district_id: toId(dto.fk_district_id),
    is_google_point: toBool(dto.is_google_point, false),
    capture_address: orNull(dto.capture_address),
    is_active: toBool(dto.is_active, true),
  };
  if (!data.location_name) return { error: "Location name is required" };
  if (data.location_name.length > 200) return { error: "Location name is too long" };
  if (data.location_name_alt?.length > 200) return { error: "Alternate name is too long" };
  if (data.location_no?.length > 30) return { error: "Location number is too long" };
  if (data.capture_address?.length > 500) return { error: "Address is too long" };
  if (!data.fk_stop_type_id) return { error: "Stop type is required" };
  if (!isLat(data.latitude) || data.latitude === 0) return { error: "Invalid latitude" };
  if (!isLon(data.longitude) || data.longitude === 0) return { error: "Invalid longitude" };
  if (data.fk_district_id && !data.fk_state_id) return { error: "Select State before District" };
  return { data };
};

/** Checks foreign keys (stop type, state, district). Returns an error message or null. */
const checkRefs = async (actor, data) => {
  if (!(await stopTypeExists(actor, data.fk_stop_type_id))) return "Invalid stop type";
  if (data.fk_state_id) {
    const state = await State_Master.findOne({ where: { StateId: data.fk_state_id, IsDeleted: 0 }, attributes: ["StateId"], raw: true });
    if (!state) return "Invalid State";
  }
  if (data.fk_district_id) {
    const district = await district_master.findOne({
      where: { district_id: data.fk_district_id, pk_state_id: data.fk_state_id }, attributes: ["district_id"], raw: true,
    });
    if (!district) return "Invalid District for the selected State";
  }
  return null;
};

/** Same name at the same point for one customer = duplicate (old SP "Data already exists"). */
const isDuplicate = async (actor, customer, data, excludeId = null) =>
  !!(await route_location_master.findOne({
    where: {
      ...customerWhere(actor, customer),
      location_name: data.location_name,
      latitude: data.latitude,
      longitude: data.longitude,
      ...notDeletedExcept("pk_location_id", excludeId),
    },
    attributes: ["pk_location_id"],
    raw: true,
  }));

/** Adds stop type / state / district names for the grid. */
const withNames = async (rows) => {
  const ids = (key) => [...new Set(rows.map((r) => r[key]).filter(Boolean))];
  const [types, states, districts] = await Promise.all([
    ids("fk_stop_type_id").length
      ? route_stop_type_master.findAll({ where: { pk_stop_type_id: ids("fk_stop_type_id") }, attributes: ["pk_stop_type_id", "stop_type_name"], raw: true })
      : [],
    ids("fk_state_id").length
      ? State_Master.findAll({ where: { StateId: ids("fk_state_id") }, attributes: ["StateId", "StateName"], raw: true })
      : [],
    ids("fk_district_id").length
      ? district_master.findAll({ where: { district_id: ids("fk_district_id") }, attributes: ["district_id", "district_name"], raw: true })
      : [],
  ]);
  const typeMap = new Map(types.map((t) => [t.pk_stop_type_id, t.stop_type_name]));
  const stateMap = new Map(states.map((s) => [s.StateId, s.StateName]));
  const districtMap = new Map(districts.map((d) => [d.district_id, d.district_name]));
  return rows.map((r) => ({
    ...r,
    stop_type_name: typeMap.get(r.fk_stop_type_id) ?? null,
    state_name: stateMap.get(r.fk_state_id) ?? null,
    district_name: districtMap.get(r.fk_district_id) ?? null,
  }));
};

/** Location grid (old Search_Stop_v2): search, stop type (one or comma list), state, district, google point. */
export const listLocations = async (actor, query = {}) => {
  const customer = await resolveCustomer(actor, query.user_id);
  if (!customer) return NO_CUSTOMER;
  const where = customerWhere(actor, customer);
  const search = clean(query.searchText);
  if (search) {
    const pattern = likePattern(search);
    where[Op.or] = ["location_name", "location_name_alt", "location_no"].map((k) => ({ [k]: { [Op.like]: pattern } }));
  }
  const types = clean(query.fk_stop_type_id).split(",").map(toId).filter(Boolean);
  if (types.length) where.fk_stop_type_id = { [Op.in]: types };
  if (toId(query.fk_state_id)) where.fk_state_id = toId(query.fk_state_id);
  if (toId(query.fk_district_id)) where.fk_district_id = toId(query.fk_district_id);
  if (query.is_google_point !== undefined && query.is_google_point !== "") where.is_google_point = toBool(query.is_google_point);

  const { page, limit, offset } = paging(query);
  const { count, rows } = await route_location_master.findAndCountAll({
    where,
    order: [["location_name", "ASC"], ["pk_location_id", "DESC"]],
    offset,
    limit,
    raw: true,
  });
  return {
    status: 200,
    message: "Locations fetched successfully",
    data: { data: await withNames(rows), totalCount: count, pageNumber: page, pageSize: limit },
  };
};

/** Light list for dropdowns, optionally by stop type (old GetStopListViaStopType). */
export const locationDropdown = async (actor, query = {}) => {
  const customer = await resolveCustomer(actor, query.user_id);
  if (!customer) return NO_CUSTOMER;
  const where = { ...customerWhere(actor, customer), is_active: true };
  if (toId(query.fk_stop_type_id)) where.fk_stop_type_id = toId(query.fk_stop_type_id);
  const search = clean(query.searchText);
  if (search) where.location_name = { [Op.like]: likePattern(search) };
  const rows = await route_location_master.findAll({
    where,
    attributes: ["pk_location_id", "location_name", "latitude", "longitude", "fk_stop_type_id"],
    order: [["location_name", "ASC"]],
    limit: 2000,
    raw: true,
  });
  return { status: 200, message: "Locations fetched successfully", data: rows };
};

export const getLocation = async (actor, query = {}) => {
  const customer = await resolveCustomer(actor, query.user_id);
  if (!customer) return NO_CUSTOMER;
  const id = toId(query.pk_location_id);
  if (!id) return { status: 400, message: "Invalid pk_location_id" };
  const row = await route_location_master.findOne({ where: { ...customerWhere(actor, customer), pk_location_id: id }, raw: true });
  if (!row) return { status: 404, message: "Location not found" };
  const [named] = await withNames([row]);
  return { status: 200, message: "Location fetched successfully", data: named };
};

export const addLocation = async (dto, actor) => {
  const customer = await resolveCustomer(actor, dto.user_id);
  if (!customer) return NO_CUSTOMER;
  const { error, data } = buildLocation(dto);
  if (error) return { status: 400, message: error };
  const refError = await checkRefs(actor, data);
  if (refError) return { status: 400, message: refError };
  if (await isDuplicate(actor, customer, data)) return { status: 409, message: "This location already exists" };
  const row = await route_location_master.create({ ...data, ...auditCreate(actor, customer) });
  return { status: 201, message: "Location added successfully", data: { pk_location_id: row.pk_location_id } };
};

export const updateLocation = async (dto, actor) => {
  const customer = await resolveCustomer(actor, dto.user_id);
  if (!customer) return NO_CUSTOMER;
  const id = toId(dto.pk_location_id);
  if (!id) return { status: 400, message: "Invalid pk_location_id" };
  const existing = await route_location_master.findOne({ where: { ...customerWhere(actor, customer), pk_location_id: id } });
  if (!existing) return { status: 404, message: "Location not found" };
  const { error, data } = buildLocation(dto);
  if (error) return { status: 400, message: error };
  const refError = await checkRefs(actor, data);
  if (refError) return { status: 400, message: refError };
  if (await isDuplicate(actor, customer, data, id)) return { status: 409, message: "This location already exists" };
  await existing.update({ ...data, ...auditUpdate(actor) });
  return { status: 200, message: "Location updated successfully" };
};

/** Moves only the map point of a stop (old UpdateStopGeoData). */
export const updateLocationGeo = async (dto, actor) => {
  const customer = await resolveCustomer(actor, dto.user_id);
  if (!customer) return NO_CUSTOMER;
  const id = toId(dto.pk_location_id);
  if (!id) return { status: 400, message: "Invalid pk_location_id" };
  const latitude = Number(dto.latitude);
  const longitude = Number(dto.longitude);
  if (!isLat(latitude) || !isLon(longitude) || !latitude || !longitude) return { status: 400, message: "Invalid latitude / longitude" };
  const capture_address = orNull(dto.capture_address);
  if (capture_address?.length > 500) return { status: 400, message: "Address is too long" };
  const [count] = await route_location_master.update(
    { latitude, longitude, capture_address, ...auditUpdate(actor) },
    { where: { ...customerWhere(actor, customer), pk_location_id: id } }
  );
  if (!count) return { status: 404, message: "Location not found" };
  return { status: 200, message: "Location point updated successfully" };
};

export const deleteLocation = async (dto, actor) => {
  const customer = await resolveCustomer(actor, dto.user_id);
  if (!customer) return NO_CUSTOMER;
  const id = toId(dto.pk_location_id);
  if (!id) return { status: 400, message: "Invalid pk_location_id" };
  const existing = await route_location_master.findOne({ where: { ...customerWhere(actor, customer), pk_location_id: id } });
  if (!existing) return { status: 404, message: "Location not found" };

  const usedInRoute = await route_stop_mapping.findOne({
    where: { fk_location_id: id },
    include: [{ model: route_master, as: "route", attributes: [], required: true, where: { is_deleted: false } }],
    attributes: ["pk_route_stop_id"],
    raw: true,
  });
  if (usedInRoute) return { status: 409, message: "Location is mapped to a route. Remove it from the route first" };
  const usedInFence = await route_geofence_master.findOne({ where: { fk_location_id: id, is_deleted: false }, attributes: ["pk_geofence_id"], raw: true });
  if (usedInFence) return { status: 409, message: "Location has a geo-fence. Delete the geo-fence first" };

  await existing.update(auditDelete(actor));
  return { status: 200, message: "Location deleted successfully" };
};
