import { Op } from "sequelize";
import { sequelize } from "../../config/db.config.js";
import { master_device_make, master_device_make_model } from "../../models/index.js";

export const getDeviceMakeModelList = async ({ deviceMakeId, searchText = "", pageNumber = 1, pageSize = 25 } = {}) => {
  const where = { is_deleted: false };
  if (deviceMakeId !== undefined && deviceMakeId !== null && deviceMakeId !== "") {
    where.fk_device_make_id = Number(deviceMakeId);
  }
  if (searchText && String(searchText).trim()) {
    where.device_model_name = { [Op.like]: `%${String(searchText).trim()}%` };
  }
  const page = Math.max(1, Number(pageNumber) || 1);
  const limit = Math.max(1, Math.min(200, Number(pageSize) || 25));
  const { count, rows } = await master_device_make_model.findAndCountAll({
    where,
    include: [{ association: "make", attributes: [], required: false }],
    attributes: { include: [[sequelize.col("make.device_make_name"), "device_make_name"]] },
    order: [["CreatedDate", "DESC"]],
    offset: (page - 1) * limit,
    limit,
    raw: true,
  });
  return { data: rows, totalCount: count, pageNumber: page, pageSize: limit };
};

export const addDeviceMakeModel = async ({ device_model_name, fk_device_make_id }, userId) => {
  const name = String(device_model_name || "").trim();
  if (!name || !fk_device_make_id) return { status: 400, message: "device_model_name and fk_device_make_id are required" };
  const dup = await master_device_make_model.findOne({
    where: {
      is_deleted: false,
      [Op.and]: sequelize.where(sequelize.fn("LOWER", sequelize.col("device_model_name")), name.toLowerCase()),
    },
  });
  if (dup) return { status: 409, message: "Device model already exists" };

  const now = new Date();
  const row = await master_device_make_model.create({
    device_model_name: name,
    fk_device_make_id: Number(fk_device_make_id),
    CreatedBy: userId || null,
    UpdatedBy: userId || null,
    CreatedDate: now,
    UpdatedDate: now,
    is_deleted: false,
  });
  return { status: 201, message: "Device model added successfully", data: row };
};

export const updateDeviceMakeModel = async ({ pk_device_model_id, device_model_name, fk_device_make_id }, userId) => {
  const existing = await master_device_make_model.findOne({ where: { pk_device_model_id, is_deleted: false } });
  if (!existing) return { status: 404, message: "Device model not found" };
  // Not sent: the model keeps its make
  const makeId = fk_device_make_id == null ? existing.fk_device_make_id : Number(fk_device_make_id);
  if (makeId !== existing.fk_device_make_id) {
    const make = Number.isInteger(makeId)
      && await master_device_make.findOne({ where: { pk_device_make_id: makeId, is_deleted: false } });
    if (!make) return { status: 400, message: "Valid device make is required" };
  }
  await existing.update({
    device_model_name: String(device_model_name || "").trim(),
    fk_device_make_id: makeId,
    UpdatedBy: userId || null,
    UpdatedDate: new Date(),
  });
  return { status: 200, message: "Device model updated successfully", data: existing };
};

export const deleteDeviceMakeModel = async ({ pk_device_model_id }, userId) => {
  const existing = await master_device_make_model.findOne({ where: { pk_device_model_id, is_deleted: false } });
  if (!existing) return { status: 404, message: "Device model not found" };
  await existing.update({ is_deleted: true, UpdatedBy: userId || null, UpdatedDate: new Date() });
  return { status: 200, message: "Device model deleted successfully" };
};
