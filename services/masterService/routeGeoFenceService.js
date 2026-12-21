import { Op } from "sequelize";
import { sequelize } from "../../config/db.config.js";
import { route_geofence_master } from "../../models/master/routeGeoFenceModel.js";
import { route_location_master } from "../../models/master/routeLocationModel.js";
import {
  clean, toBool, toId, isLat, isLon, parsePoints, pointsToText, closeRing, centroid, likePattern, paging,
  resolveCustomer, customerWhere, auditCreate, auditUpdate, auditDelete, notDeletedExcept, NO_CUSTOMER,
} from "./routeCommonService.js";

/* Registration > Add Geo Fence (old Stop_Master_Geo_Fence: Add_Stop_GeoFence,
   Search_Stop_Geo_Fence_Polygon, Search_Stop). */

const MAX_POINTS = 500;

/** Builds and validates a geo-fence. Returns `{ error }` or `{ data }`. */
const buildFence = (dto) => {
  const points = parsePoints(dto.corners);
  if (!points) return { error: "Draw the geo-fence on the map (Latitude/Longitude list is invalid)" };
  const distinct = new Set(points.map((p) => p.join(" ")));
  if (distinct.size < 3) return { error: "Geo-fence needs at least 3 points" };
  if (points.length > MAX_POINTS) return { error: `Geo-fence can have at most ${MAX_POINTS} points` };
  const ring = closeRing(points);

  let latitude = Number(dto.latitude);
  let longitude = Number(dto.longitude);
  if (!isLat(latitude) || !isLon(longitude) || !latitude || !longitude) [latitude, longitude] = centroid(ring);

  const radius = dto.radius === undefined || dto.radius === null || dto.radius === "" ? null : Number(dto.radius);
  if (radius !== null && (!Number.isInteger(radius) || radius < 0 || radius > 100000)) return { error: "Invalid radius" };

  const data = {
    fk_location_id: toId(dto.fk_location_id),
    geofence_name: clean(dto.geofence_name),
    latitude,
    longitude,
    radius,
    corners: pointsToText(ring),
    is_active: toBool(dto.is_active, true),
  };
  if (!data.fk_location_id) return { error: "Select Stop" };
  if (!data.geofence_name) return { error: "Geo fence name is required" };
  if (data.geofence_name.length > 200) return { error: "Geo fence name is too long" };
  return { data };
};

const findLocation = (actor, customer, id, transaction) =>
  route_location_master.findOne({ where: { ...customerWhere(actor, customer), pk_location_id: id }, transaction });

const nameTaken = async (actor, customer, name, excludeId = null) =>
  !!(await route_geofence_master.findOne({
    where: { ...customerWhere(actor, customer), geofence_name: name, ...notDeletedExcept("pk_geofence_id", excludeId) },
    attributes: ["pk_geofence_id"],
    raw: true,
  }));

/** Geo-fence grid (old Search_Stop_Geo_Fence_Polygon). */
export const listGeoFences = async (actor, query = {}) => {
  const customer = await resolveCustomer(actor, query.user_id);
  if (!customer) return NO_CUSTOMER;
  const where = customerWhere(actor, customer);
  const search = clean(query.searchText);
  if (search) where.geofence_name = { [Op.like]: likePattern(search) };
  if (toId(query.fk_location_id)) where.fk_location_id = toId(query.fk_location_id);
  if (query.is_active !== undefined && query.is_active !== "") where.is_active = toBool(query.is_active);

  const { page, limit, offset } = paging(query);
  const { count, rows } = await route_geofence_master.findAndCountAll({
    where,
    include: [{ model: route_location_master, as: "location", attributes: ["location_name"], required: false }],
    order: [["geofence_name", "ASC"]],
    offset,
    limit,
    raw: true,
    nest: true,
  });
  const data = rows.map(({ location, ...r }) => ({ ...r, location_name: location?.location_name ?? null }));
  return { status: 200, message: "Geo-fences fetched successfully", data: { data, totalCount: count, pageNumber: page, pageSize: limit } };
};

export const getGeoFence = async (actor, query = {}) => {
  const customer = await resolveCustomer(actor, query.user_id);
  if (!customer) return NO_CUSTOMER;
  const id = toId(query.pk_geofence_id);
  if (!id) return { status: 400, message: "Invalid pk_geofence_id" };
  const row = await route_geofence_master.findOne({ where: { ...customerWhere(actor, customer), pk_geofence_id: id }, raw: true });
  if (!row) return { status: 404, message: "Geo-fence not found" };
  return { status: 200, message: "Geo-fence fetched successfully", data: row };
};

export const addGeoFence = async (dto, actor) => {
  const customer = await resolveCustomer(actor, dto.user_id);
  if (!customer) return NO_CUSTOMER;
  const { error, data } = buildFence(dto);
  if (error) return { status: 400, message: error };
  if (await nameTaken(actor, customer, data.geofence_name)) return { status: 409, message: "Geo fence name already exists" };

  return sequelize.transaction(async (transaction) => {
    const location = await findLocation(actor, customer, data.fk_location_id, transaction);
    if (!location) return { status: 400, message: "Invalid Stop" };
    const row = await route_geofence_master.create({ ...data, ...auditCreate(actor, customer) }, { transaction });
    // Old SP also copied the polygon onto the stop (Stop_Master.Corners)
    await location.update({ corners: data.corners, ...auditUpdate(actor) }, { transaction });
    return { status: 201, message: "Geo-fence added successfully", data: { pk_geofence_id: row.pk_geofence_id } };
  });
};

export const updateGeoFence = async (dto, actor) => {
  const customer = await resolveCustomer(actor, dto.user_id);
  if (!customer) return NO_CUSTOMER;
  const id = toId(dto.pk_geofence_id);
  if (!id) return { status: 400, message: "Invalid pk_geofence_id" };
  const { error, data } = buildFence(dto);
  if (error) return { status: 400, message: error };
  if (await nameTaken(actor, customer, data.geofence_name, id)) return { status: 409, message: "Geo fence name already exists" };

  return sequelize.transaction(async (transaction) => {
    const existing = await route_geofence_master.findOne({ where: { ...customerWhere(actor, customer), pk_geofence_id: id }, transaction });
    if (!existing) return { status: 404, message: "Geo-fence not found" };
    const location = await findLocation(actor, customer, data.fk_location_id, transaction);
    if (!location) return { status: 400, message: "Invalid Stop" };
    if (existing.fk_location_id !== data.fk_location_id) {
      await route_location_master.update({ corners: null, ...auditUpdate(actor) },
        { where: { pk_location_id: existing.fk_location_id, corners: existing.corners }, transaction });
    }
    await existing.update({ ...data, ...auditUpdate(actor) }, { transaction });
    await location.update({ corners: data.is_active ? data.corners : null, ...auditUpdate(actor) }, { transaction });
    return { status: 200, message: "Geo-fence updated successfully" };
  });
};

export const deleteGeoFence = async (dto, actor) => {
  const customer = await resolveCustomer(actor, dto.user_id);
  if (!customer) return NO_CUSTOMER;
  const id = toId(dto.pk_geofence_id);
  if (!id) return { status: 400, message: "Invalid pk_geofence_id" };
  return sequelize.transaction(async (transaction) => {
    const existing = await route_geofence_master.findOne({ where: { ...customerWhere(actor, customer), pk_geofence_id: id }, transaction });
    if (!existing) return { status: 404, message: "Geo-fence not found" };
    await existing.update(auditDelete(actor), { transaction });
    await route_location_master.update({ corners: null, ...auditUpdate(actor) },
      { where: { pk_location_id: existing.fk_location_id, corners: existing.corners }, transaction });
    return { status: 200, message: "Geo-fence deleted successfully" };
  });
};
