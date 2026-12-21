import { Op } from "sequelize";
import { sequelize } from "../../config/db.config.js";
import { route_master, route_stop_mapping } from "../../models/master/routeMasterModel.js";
import { route_location_master } from "../../models/master/routeLocationModel.js";
import { route_fencing_master } from "../../models/master/routeFencingModel.js";
import {
  clean, orNull, toBool, toId, likePattern, paging, distanceKm, resolveCustomer, customerWhere,
  auditCreate, auditUpdate, auditDelete, notDeletedExcept, NO_CUSTOMER,
} from "./routeCommonService.js";

/* Registration > Route Master (old ROUTES: ADD_RouteMaster11-12-2023, GridBindRouteMaster, usp_Route_List)
   Registration > Mapping Route with Stops (old ROUTES + Route_Stop: usp_Create_Routes, usp_Create_RouteStops,
   usp_Get_RouteForEdit, usp_Update_Routes, GetDepartmentRouteList, routestopmasterlist). */

export const DIRECTIONS = ["BOTH", "UP", "DOWN"];
const UP = 1;
const DOWN = 2;

const MASTER_TEXT = {
  route_group_no: ["Route group no.", 50, true],
  origin: ["Origin", 200, true],
  depot: ["Depot", 200, true],
  destination: ["Destination", 200, true],
  via: ["Via", 300, true],
  origin_to_depot: ["Origin to depot", 300, true],
  depot_to_origin: ["Depot to origin", 300, true],
  route_color: ["Route colour", 50, true],
  grade: ["Grade", 50, false],
  night_halt: ["Night halt", 200, false],
};

const toKm = (v) => {
  const n = Number(v);
  return Number.isFinite(n) && n >= 0 && n < 100000000 ? Math.round(n * 100) / 100 : null;
};

/** route_no + route_name + scheduled_km — common to both screens. */
const buildHeader = (dto) => {
  const data = {
    route_no: clean(dto.route_no).toUpperCase(),
    route_name: clean(dto.route_name),
    scheduled_km: toKm(dto.scheduled_km),
  };
  if (!data.route_no) return { error: "Route number is required" };
  if (data.route_no.length > 50) return { error: "Route number is too long" };
  if (!data.route_name) return { error: "Route name is required" };
  if (data.route_name.length > 200) return { error: "Route name is too long" };
  if (data.scheduled_km === null) return { error: "Invalid scheduled km" };
  return { data };
};

/** Full Route Master record (all fields of the Route Master screen). */
const buildMaster = (dto) => {
  const { error, data } = buildHeader(dto);
  if (error) return { error };
  for (const [key, [label, length, required]] of Object.entries(MASTER_TEXT)) {
    const value = orNull(dto[key]);
    if (!value && required) return { error: label + " is required" };
    if (value && value.length > length) return { error: label + " is too long" };
    data[key] = value;
  }
  const roundTrip = dto.round_trip === undefined || dto.round_trip === "" || dto.round_trip === null ? null : Number(dto.round_trip);
  if (roundTrip !== null && (!Number.isInteger(roundTrip) || roundTrip < 0 || roundTrip > 100)) return { error: "Invalid round trip" };
  data.round_trip = roundTrip;
  data.is_active = toBool(dto.is_active, true);
  return { data };
};

const routeNoTaken = async (actor, customer, routeNo, excludeId = null, transaction) =>
  !!(await route_master.findOne({
    where: { ...customerWhere(actor, customer), route_no: routeNo, ...notDeletedExcept("pk_route_id", excludeId) },
    attributes: ["pk_route_id"],
    raw: true,
    transaction,
  }));

/* ------------------------------ Route Master ------------------------------ */

/** Route grid (old GridBindRouteMaster / usp_Route_List). */
export const listRoutes = async (actor, query = {}) => {
  const customer = await resolveCustomer(actor, query.user_id);
  if (!customer) return NO_CUSTOMER;
  const where = customerWhere(actor, customer);
  const search = clean(query.searchText);
  if (search) {
    const pattern = likePattern(search);
    where[Op.or] = ["route_no", "route_name", "route_group_no", "origin", "destination", "depot"].map((k) => ({ [k]: { [Op.like]: pattern } }));
  }
  if (query.is_active !== undefined && query.is_active !== "") where.is_active = toBool(query.is_active);
  const { page, limit, offset } = paging(query);
  const { count, rows } = await route_master.findAndCountAll({ where, order: [["route_no", "ASC"]], offset, limit, raw: true });
  return { status: 200, message: "Routes fetched successfully", data: { data: rows, totalCount: count, pageNumber: page, pageSize: limit } };
};

/** Route dropdown (old GetRouteBind). */
export const routeDropdown = async (actor, query = {}) => {
  const customer = await resolveCustomer(actor, query.user_id);
  if (!customer) return NO_CUSTOMER;
  const rows = await route_master.findAll({
    where: { ...customerWhere(actor, customer), is_active: true },
    attributes: ["pk_route_id", "route_no", "route_name", "route_color"],
    order: [["route_no", "ASC"]],
    raw: true,
  });
  return { status: 200, message: "Routes fetched successfully", data: rows };
};

export const getRoute = async (actor, query = {}) => {
  const customer = await resolveCustomer(actor, query.user_id);
  if (!customer) return NO_CUSTOMER;
  const id = toId(query.pk_route_id);
  if (!id) return { status: 400, message: "Invalid pk_route_id" };
  const row = await route_master.findOne({ where: { ...customerWhere(actor, customer), pk_route_id: id }, raw: true });
  return row ? { status: 200, message: "Route fetched successfully", data: row } : { status: 404, message: "Route not found" };
};

export const addRoute = async (dto, actor) => {
  const customer = await resolveCustomer(actor, dto.user_id);
  if (!customer) return NO_CUSTOMER;
  const { error, data } = buildMaster(dto);
  if (error) return { status: 400, message: error };
  if (await routeNoTaken(actor, customer, data.route_no)) return { status: 409, message: "Route number already exists" };
  const row = await route_master.create({ ...data, ...auditCreate(actor, customer) });
  return { status: 201, message: "Route added successfully", data: { pk_route_id: row.pk_route_id } };
};

export const updateRoute = async (dto, actor) => {
  const customer = await resolveCustomer(actor, dto.user_id);
  if (!customer) return NO_CUSTOMER;
  const id = toId(dto.pk_route_id);
  if (!id) return { status: 400, message: "Invalid pk_route_id" };
  const existing = await route_master.findOne({ where: { ...customerWhere(actor, customer), pk_route_id: id } });
  if (!existing) return { status: 404, message: "Route not found" };
  const { error, data } = buildMaster(dto);
  if (error) return { status: 400, message: error };
  if (await routeNoTaken(actor, customer, data.route_no, id)) return { status: 409, message: "Route number already exists" };
  await existing.update({ ...data, ...auditUpdate(actor) });
  return { status: 200, message: "Route updated successfully" };
};

/** Soft-deletes the route and its fencing; stop mapping rows stay for history. */
export const deleteRoute = async (dto, actor) => {
  const customer = await resolveCustomer(actor, dto.user_id);
  if (!customer) return NO_CUSTOMER;
  const id = toId(dto.pk_route_id);
  if (!id) return { status: 400, message: "Invalid pk_route_id" };
  return sequelize.transaction(async (transaction) => {
    const existing = await route_master.findOne({ where: { ...customerWhere(actor, customer), pk_route_id: id }, transaction });
    if (!existing) return { status: 404, message: "Route not found" };
    await existing.update(auditDelete(actor), { transaction });
    await route_fencing_master.update(auditDelete(actor), { where: { fk_route_id: id, is_deleted: false }, transaction });
    return { status: 200, message: "Route deleted successfully" };
  });
};

/* ------------------------ Mapping Route with Stops ------------------------ */

/** Validates the stop list: [{ fk_location_id, scheduled_km }] in travel order. */
const buildStops = (stops) => {
  if (!Array.isArray(stops) || stops.length < 2) return { error: "Select at least 2 stops" };
  if (stops.length > 300) return { error: "A route can have at most 300 stops" };
  const list = [];
  for (const [i, s] of stops.entries()) {
    const id = toId(s?.fk_location_id);
    if (!id) return { error: `Invalid stop at position ${i + 1}` };
    if (list.length && list.at(-1).fk_location_id === id) return { error: `Stop at position ${i + 1} repeats the previous stop` };
    const km = s?.scheduled_km === undefined || s?.scheduled_km === "" ? 0 : toKm(s.scheduled_km);
    if (km === null) return { error: `Invalid km at position ${i + 1}` };
    list.push({ fk_location_id: id, scheduled_km: km });
  }
  return { list };
};

/**
 * Expands the ordered stop list into Route_Stop rows, same rules as the old CreateRouteStops():
 *  - UP   : given order, direction_sn 1, label "first-last"
 *  - DOWN : given order, direction_sn 2, label "first-last"
 *  - BOTH : UP rows + the reversed list as direction_sn 2 with label "last-first".
 *    For the reversed leg the km is measured from the new start (total - km) instead of
 *    re-using the UP km as the old code did.
 */
export const expandStops = (list, names, direction) => {
  const first = names.get(list[0].fk_location_id);
  const last = names.get(list.at(-1).fk_location_id);
  const forward = (sn, label) =>
    list.map((s, i) => ({ ...s, sequence_no: i + 1, direction: label, direction_sn: sn }));
  if (direction === "UP") return forward(UP, `${first}-${last}`);
  if (direction === "DOWN") return forward(DOWN, `${first}-${last}`);
  const total = Math.max(...list.map((s) => s.scheduled_km));
  const back = [...list].reverse().map((s, i) => ({
    fk_location_id: s.fk_location_id,
    scheduled_km: Math.round((total - s.scheduled_km) * 100) / 100,
    sequence_no: i + 1,
    direction: `${last}-${first}`,
    direction_sn: DOWN,
  }));
  return [...forward(UP, `${first}-${last}`), ...back];
};

/** Checks every stop is a live location of the customer; returns Map(id -> name) or null. */
const stopNames = async (actor, customer, list, transaction) => {
  const ids = [...new Set(list.map((s) => s.fk_location_id))];
  const rows = await route_location_master.findAll({
    where: { ...customerWhere(actor, customer), pk_location_id: { [Op.in]: ids } },
    attributes: ["pk_location_id", "location_name"],
    raw: true,
    transaction,
  });
  return rows.length === ids.length ? new Map(rows.map((r) => [r.pk_location_id, r.location_name])) : null;
};

const buildMapping = (dto) => {
  const { error, data } = buildHeader(dto);
  if (error) return { error };
  const direction = clean(dto.direction || "BOTH").toUpperCase();
  if (!DIRECTIONS.includes(direction)) return { error: "Direction must be BOTH, UP or DOWN" };
  const stops = buildStops(dto.stops);
  if (stops.error) return { error: stops.error };
  return { data: { ...data, direction, no_of_stops: stops.list.length }, list: stops.list };
};

const saveStops = async (actor, routeId, rows, transaction) => {
  await route_stop_mapping.destroy({ where: { fk_route_id: routeId }, transaction });
  await route_stop_mapping.bulkCreate(
    rows.map((r) => ({ ...r, fk_route_id: routeId, CreatedBy: actor.userId, CreatedDate: new Date() })),
    { transaction }
  );
};

/** Old CreateRoute: route header + stops in one transaction. */
export const createRouteWithStops = async (dto, actor) => {
  const customer = await resolveCustomer(actor, dto.user_id);
  if (!customer) return NO_CUSTOMER;
  const { error, data, list } = buildMapping(dto);
  if (error) return { status: 400, message: error };
  return sequelize.transaction(async (transaction) => {
    if (await routeNoTaken(actor, customer, data.route_no, null, transaction)) return { status: 409, message: "Route number already exists" };
    const names = await stopNames(actor, customer, list, transaction);
    if (!names) return { status: 400, message: "One or more stops are invalid" };
    const route = await route_master.create({ ...data, ...auditCreate(actor, customer) }, { transaction });
    await saveStops(actor, route.pk_route_id, expandStops(list, names, data.direction), transaction);
    return { status: 201, message: "Route created successfully", data: { pk_route_id: route.pk_route_id } };
  });
};

/** Old UpdateRoute: header update + stops replaced. */
export const updateRouteWithStops = async (dto, actor) => {
  const customer = await resolveCustomer(actor, dto.user_id);
  if (!customer) return NO_CUSTOMER;
  const id = toId(dto.pk_route_id);
  if (!id) return { status: 400, message: "Invalid pk_route_id" };
  const { error, data, list } = buildMapping(dto);
  if (error) return { status: 400, message: error };
  return sequelize.transaction(async (transaction) => {
    const route = await route_master.findOne({ where: { ...customerWhere(actor, customer), pk_route_id: id }, transaction });
    if (!route) return { status: 404, message: "Route not found" };
    if (await routeNoTaken(actor, customer, data.route_no, id, transaction)) return { status: 409, message: "Route number already exists" };
    const names = await stopNames(actor, customer, list, transaction);
    if (!names) return { status: 400, message: "One or more stops are invalid" };
    await route.update({ ...data, ...auditUpdate(actor) }, { transaction });
    await saveStops(actor, id, expandStops(list, names, data.direction), transaction);
    return { status: 200, message: "Route updated successfully" };
  });
};

const stopRows = (routeIds, directionSn) =>
  route_stop_mapping.findAll({
    where: { fk_route_id: { [Op.in]: routeIds }, ...(directionSn ? { direction_sn: directionSn } : {}) },
    include: [{ model: route_location_master, as: "location", attributes: ["location_name", "latitude", "longitude"], required: false }],
    order: [["fk_route_id", "ASC"], ["direction_sn", "ASC"], ["sequence_no", "ASC"]],
    raw: true,
    nest: true,
  }).then((rows) => rows.map(({ location, ...r }) => ({
    ...r,
    location_name: location?.location_name ?? null,
    latitude: location?.latitude ?? null,
    longitude: location?.longitude ?? null,
  })));

/** Old usp_Get_RouteForEdit: route header + UP stops in the order they were entered. */
export const getRouteForEdit = async (actor, query = {}) => {
  const customer = await resolveCustomer(actor, query.user_id);
  if (!customer) return NO_CUSTOMER;
  const id = toId(query.pk_route_id);
  if (!id) return { status: 400, message: "Invalid pk_route_id" };
  const route = await route_master.findOne({
    where: { ...customerWhere(actor, customer), pk_route_id: id },
    attributes: ["pk_route_id", "route_no", "route_name", "scheduled_km", "no_of_stops", "direction", "route_color"],
    raw: true,
  });
  if (!route) return { status: 404, message: "Route not found" };
  const all = await stopRows([id]);
  // The entry list is the UP leg (or the DOWN leg for DOWN-only routes)
  const entry = all.filter((s) => s.direction_sn === (route.direction === "DOWN" ? DOWN : UP));
  return { status: 200, message: "Route fetched successfully", data: { ...route, direction: route.direction || "BOTH", stops: entry } };
};

/**
 * Old routestopmasterlist: stops of one direction with distance between consecutive stops
 * and the total (old code had the haversine commented out and returned 0).
 */
export const getRouteStops = async (actor, query = {}) => {
  const customer = await resolveCustomer(actor, query.user_id);
  if (!customer) return NO_CUSTOMER;
  const id = toId(query.pk_route_id);
  if (!id) return { status: 400, message: "Invalid pk_route_id" };
  const directionSn = Number(query.direction_sn) === DOWN ? DOWN : UP;
  const route = await route_master.findOne({ where: { ...customerWhere(actor, customer), pk_route_id: id }, attributes: ["route_name"], raw: true });
  if (!route) return { status: 404, message: "Route not found" };
  const rows = await stopRows([id], directionSn);
  let total = 0;
  const data = rows.map((r, i) => {
    const prev = rows[i - 1];
    const gap = prev && prev.latitude !== null && r.latitude !== null
      ? distanceKm([prev.latitude, prev.longitude], [r.latitude, r.longitude]) : 0;
    total += gap;
    return { ...r, route_name: route.route_name, distance_from_prev_km: Math.round(gap * 1000) / 1000 };
  });
  return { status: 200, message: "Route stops fetched successfully", data: { stops: data, total_distance_km: Math.round(total * 1000) / 1000 } };
};

/** Old GetDepartmentRouteList: every route of the customer with its UP stops (for map display). */
export const listRoutesWithStops = async (actor, query = {}) => {
  const customer = await resolveCustomer(actor, query.user_id);
  if (!customer) return NO_CUSTOMER;
  const routes = await route_master.findAll({
    where: { ...customerWhere(actor, customer), is_active: true },
    attributes: ["pk_route_id", "route_no", "route_name", "route_color"],
    order: [["route_name", "ASC"]],
    raw: true,
  });
  const stops = routes.length ? await stopRows(routes.map((r) => r.pk_route_id), UP) : [];
  const byRoute = new Map();
  for (const s of stops) byRoute.set(s.fk_route_id, [...(byRoute.get(s.fk_route_id) ?? []), s]);
  return {
    status: 200,
    message: "Routes fetched successfully",
    data: routes.map((r) => ({ ...r, stops: byRoute.get(r.pk_route_id) ?? [] })),
  };
};
