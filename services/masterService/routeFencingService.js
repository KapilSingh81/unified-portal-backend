import { Op } from "sequelize";
import { route_fencing_master } from "../../models/master/routeFencingModel.js";
import { route_master } from "../../models/master/routeMasterModel.js";
import {
  clean, orNull, toBool, toId, parsePoints, pointsToText, likePattern, paging, resolveCustomer, customerWhere,
  auditCreate, auditUpdate, auditDelete, notDeletedExcept, NO_CUSTOMER,
} from "./routeCommonService.js";

/* Registration > Route Fencing (old ROUTES.Fencing_Data: usp_Create_RouteFence, usp_Get_RouteFence_List). */

const MAX_POINTS = 5000;

const buildFence = (dto) => {
  const points = parsePoints(dto.fencing_data);
  if (!points || points.length < 2) return { error: "Draw the route fence on the map (at least 2 points)" };
  if (points.length > MAX_POINTS) return { error: `Route fence can have at most ${MAX_POINTS} points` };
  const data = {
    fk_route_id: toId(dto.fk_route_id),
    fence_name: orNull(dto.fence_name),
    fencing_data: pointsToText(points),
    is_active: toBool(dto.is_active, true),
  };
  if (!data.fk_route_id) return { error: "Select Route" };
  if (data.fence_name?.length > 200) return { error: "Route fence name is too long" };
  return { data };
};

const routeOfCustomer = (actor, customer, id) =>
  route_master.findOne({ where: { ...customerWhere(actor, customer), pk_route_id: id }, attributes: ["pk_route_id"], raw: true });

const fenceExistsForRoute = async (actor, customer, routeId, excludeId = null) =>
  !!(await route_fencing_master.findOne({
    where: { ...customerWhere(actor, customer), fk_route_id: routeId, ...notDeletedExcept("pk_route_fence_id", excludeId) },
    attributes: ["pk_route_fence_id"],
    raw: true,
  }));

/** Route fence grid (old usp_Get_RouteFence_List): Route No., Route Name, Route Color, Fencing Data. */
export const listRouteFences = async (actor, query = {}) => {
  const customer = await resolveCustomer(actor, query.user_id);
  if (!customer) return NO_CUSTOMER;
  const where = customerWhere(actor, customer);
  if (toId(query.fk_route_id)) where.fk_route_id = toId(query.fk_route_id);
  if (query.is_active !== undefined && query.is_active !== "") where.is_active = toBool(query.is_active);
  const routeWhere = { is_deleted: false };
  const search = clean(query.searchText);
  if (search) {
    const pattern = likePattern(search);
    routeWhere[Op.or] = [{ route_no: { [Op.like]: pattern } }, { route_name: { [Op.like]: pattern } }];
  }
  const { page, limit, offset } = paging(query);
  const { count, rows } = await route_fencing_master.findAndCountAll({
    where,
    include: [{ model: route_master, as: "route", attributes: ["route_no", "route_name", "route_color"], required: true, where: routeWhere }],
    order: [[{ model: route_master, as: "route" }, "route_no", "ASC"]],
    offset,
    limit,
    raw: true,
    nest: true,
  });
  const data = rows.map(({ route, ...r }) => ({ ...r, ...route }));
  return { status: 200, message: "Route fences fetched successfully", data: { data, totalCount: count, pageNumber: page, pageSize: limit } };
};

export const getRouteFence = async (actor, query = {}) => {
  const customer = await resolveCustomer(actor, query.user_id);
  if (!customer) return NO_CUSTOMER;
  const id = toId(query.pk_route_fence_id);
  if (!id) return { status: 400, message: "Invalid pk_route_fence_id" };
  const row = await route_fencing_master.findOne({ where: { ...customerWhere(actor, customer), pk_route_fence_id: id }, raw: true });
  return row ? { status: 200, message: "Route fence fetched successfully", data: row } : { status: 404, message: "Route fence not found" };
};

export const addRouteFence = async (dto, actor) => {
  const customer = await resolveCustomer(actor, dto.user_id);
  if (!customer) return NO_CUSTOMER;
  const { error, data } = buildFence(dto);
  if (error) return { status: 400, message: error };
  if (!(await routeOfCustomer(actor, customer, data.fk_route_id))) return { status: 400, message: "Invalid Route" };
  if (await fenceExistsForRoute(actor, customer, data.fk_route_id))
    return { status: 409, message: "This route already has a fence. Edit the existing fence instead" };
  const row = await route_fencing_master.create({ ...data, ...auditCreate(actor, customer) });
  return { status: 201, message: "Route fencing created successfully", data: { pk_route_fence_id: row.pk_route_fence_id } };
};

export const updateRouteFence = async (dto, actor) => {
  const customer = await resolveCustomer(actor, dto.user_id);
  if (!customer) return NO_CUSTOMER;
  const id = toId(dto.pk_route_fence_id);
  if (!id) return { status: 400, message: "Invalid pk_route_fence_id" };
  const existing = await route_fencing_master.findOne({ where: { ...customerWhere(actor, customer), pk_route_fence_id: id } });
  if (!existing) return { status: 404, message: "Route fence not found" };
  const { error, data } = buildFence(dto);
  if (error) return { status: 400, message: error };
  if (!(await routeOfCustomer(actor, customer, data.fk_route_id))) return { status: 400, message: "Invalid Route" };
  if (await fenceExistsForRoute(actor, customer, data.fk_route_id, id))
    return { status: 409, message: "This route already has a fence" };
  await existing.update({ ...data, ...auditUpdate(actor) });
  return { status: 200, message: "Route fencing updated successfully" };
};

export const deleteRouteFence = async (dto, actor) => {
  const customer = await resolveCustomer(actor, dto.user_id);
  if (!customer) return NO_CUSTOMER;
  const id = toId(dto.pk_route_fence_id);
  if (!id) return { status: 400, message: "Invalid pk_route_fence_id" };
  const [count] = await route_fencing_master.update(auditDelete(actor), {
    where: { ...customerWhere(actor, customer), pk_route_fence_id: id },
  });
  return count ? { status: 200, message: "Route fencing deleted successfully" } : { status: 404, message: "Route fence not found" };
};
