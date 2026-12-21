import { Op } from "sequelize";
import { route_stop_type_master, route_location_master } from "../../models/master/routeLocationModel.js";
import { clean, toBool, toId, likePattern, paging } from "./routeCommonService.js";

/* Stop Type master (old SkyITMS proc_StopTypeList). Feeds the Stop Type dropdown of Add Location.
   Global types (company_id NULL) are shared by every company and only a super admin may change them.
   Company admins add their own types; normal users can only read. */

const visibleTo = (actor) => ({ is_deleted: false, [Op.or]: [{ company_id: null }, { company_id: actor.companyId }] });

const canWrite = (actor) => actor.isAdmin || actor.isSuperAdmin;

/** Finds a live type the actor may change: own company's, or a global one for super admin. */
const editable = (actor, id) =>
  route_stop_type_master.findOne({
    where: {
      pk_stop_type_id: id,
      is_deleted: false,
      company_id: actor.isSuperAdmin ? { [Op.or]: [null, actor.companyId] } : actor.companyId,
    },
  });

const buildType = (dto, actor) => {
  const data = {
    stop_type_name: clean(dto.stop_type_name).replace(/\s+/g, " "),
    is_active: toBool(dto.is_active, true),
  };
  if (!data.stop_type_name) return { error: "Stop type name is required" };
  if (data.stop_type_name.length > 100) return { error: "Stop type name is too long" };
  const global = toBool(dto.is_global, false);
  if (global && !actor.isSuperAdmin) return { error: "Only super admin can create a global stop type" };
  data.company_id = global ? null : actor.companyId;
  return { data };
};

/** Same name already visible to this company (global or own). */
const nameTaken = async (actor, name, excludeId = null) =>
  !!(await route_stop_type_master.findOne({
    where: {
      ...visibleTo(actor),
      stop_type_name: name,
      ...(excludeId ? { pk_stop_type_id: { [Op.ne]: excludeId } } : {}),
    },
    attributes: ["pk_stop_type_id"],
    raw: true,
  }));

/** Grid: global + own company types, with search, status filter and how many live locations use each. */
export const listStopTypes = async (actor, query = {}) => {
  const where = visibleTo(actor);
  const search = clean(query.searchText);
  if (search) where.stop_type_name = { [Op.like]: likePattern(search) };
  if (query.is_active !== undefined && query.is_active !== "") where.is_active = toBool(query.is_active);
  const { page, limit, offset } = paging(query);
  const { count, rows } = await route_stop_type_master.findAndCountAll({
    where,
    attributes: ["pk_stop_type_id", "company_id", "stop_type_name", "is_active", "CreatedDate", "UpdatedDate"],
    order: [["stop_type_name", "ASC"]],
    offset,
    limit,
    raw: true,
  });
  const ids = rows.map((r) => r.pk_stop_type_id);
  const usage = ids.length
    ? await route_location_master.count({
        where: { company_id: actor.companyId, is_deleted: false, fk_stop_type_id: { [Op.in]: ids } },
        group: ["fk_stop_type_id"],
      })
    : [];
  const used = new Map(usage.map((u) => [u.fk_stop_type_id, Number(u.count)]));
  const data = rows.map((r) => ({
    ...r,
    is_global: r.company_id === null,
    can_edit: r.company_id === null ? Boolean(actor.isSuperAdmin) : canWrite(actor),
    location_count: used.get(r.pk_stop_type_id) ?? 0,
  }));
  return { status: 200, message: "Stop types fetched successfully", data: { data, totalCount: count, pageNumber: page, pageSize: limit } };
};

export const getStopType = async (actor, query = {}) => {
  const id = toId(query.pk_stop_type_id);
  if (!id) return { status: 400, message: "Invalid pk_stop_type_id" };
  const row = await route_stop_type_master.findOne({ where: { ...visibleTo(actor), pk_stop_type_id: id }, raw: true });
  if (!row) return { status: 404, message: "Stop type not found" };
  return { status: 200, message: "Stop type fetched successfully", data: { ...row, is_global: row.company_id === null } };
};

export const addStopType = async (dto, actor) => {
  if (!canWrite(actor)) return { status: 403, message: "Only admin can add stop types" };
  const { error, data } = buildType(dto, actor);
  if (error) return { status: 400, message: error };
  if (await nameTaken(actor, data.stop_type_name)) return { status: 409, message: "Stop type already exists" };
  const row = await route_stop_type_master.create({ ...data, CreatedBy: actor.userId, CreatedDate: new Date() });
  return { status: 201, message: "Stop type added successfully", data: { pk_stop_type_id: row.pk_stop_type_id } };
};

export const updateStopType = async (dto, actor) => {
  if (!canWrite(actor)) return { status: 403, message: "Only admin can change stop types" };
  const id = toId(dto.pk_stop_type_id);
  if (!id) return { status: 400, message: "Invalid pk_stop_type_id" };
  const existing = await editable(actor, id);
  if (!existing) return { status: 404, message: "Stop type not found or not editable" };
  const { error, data } = buildType({ ...dto, is_global: existing.company_id === null }, actor);
  if (error) return { status: 400, message: error };
  if (await nameTaken(actor, data.stop_type_name, id)) return { status: 409, message: "Stop type already exists" };
  await existing.update({
    stop_type_name: data.stop_type_name,
    is_active: data.is_active,
    UpdatedBy: actor.userId,
    UpdatedDate: new Date(),
  });
  return { status: 200, message: "Stop type updated successfully" };
};

/** Soft delete; blocked while any live location (of any company) still uses the type. */
export const deleteStopType = async (dto, actor) => {
  if (!canWrite(actor)) return { status: 403, message: "Only admin can delete stop types" };
  const id = toId(dto.pk_stop_type_id);
  if (!id) return { status: 400, message: "Invalid pk_stop_type_id" };
  const existing = await editable(actor, id);
  if (!existing) return { status: 404, message: "Stop type not found or not editable" };
  const inUse = await route_location_master.findOne({
    where: { fk_stop_type_id: id, is_deleted: false },
    attributes: ["pk_location_id"],
    raw: true,
  });
  if (inUse) return { status: 409, message: "Stop type is used by locations. Change those locations first" };
  await existing.update({ is_deleted: true, is_active: false, DeletedBy: actor.userId, DeletedDate: new Date() });
  return { status: 200, message: "Stop type deleted successfully" };
};
