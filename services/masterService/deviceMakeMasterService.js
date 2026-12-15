import { Op } from "sequelize";
import { sequelize } from "../../config/db.config.js";
import { master_device_make } from "../../models/index.js";

export const getDeviceMakeList = async ({ searchText = "", pageNumber = 1, pageSize = 25 } = {}) => {
  const where = { is_deleted: false };
  if (searchText && String(searchText).trim()) {
    where.device_make_name = { [Op.like]: `%${String(searchText).trim()}%` };
  }
  const page = Math.max(1, Number(pageNumber) || 1);
  const limit = Math.max(1, Math.min(200, Number(pageSize) || 25));
  const { count, rows } = await master_device_make.findAndCountAll({
    where,
    order: [["CreatedDate", "DESC"]],
    offset: (page - 1) * limit,
    limit,
    raw: true,
  });
  return { data: rows, totalCount: count, pageNumber: page, pageSize: limit };
};

export const getDeviceMakeById = async (id) =>
  master_device_make.findOne({ where: { pk_device_make_id: id, is_deleted: false }, raw: true });

export const addDeviceMake = async ({ device_make_name }, userId) => {
  const name = String(device_make_name || "").trim();
  if (!name) return { status: 400, message: "device_make_name is required" };
  const dup = await master_device_make.findOne({
    where: sequelize.where(sequelize.fn("LOWER", sequelize.col("device_make_name")), name.toLowerCase()),
  });
  if (dup && !dup.is_deleted) return { status: 409, message: "Device make already exists" };

  const now = new Date();
  const row = await master_device_make.create({
    device_make_name: name,
    CreatedBy: userId || null,
    UpdatedBy: userId || null,
    CreatedDate: now,
    UpdatedDate: now,
    is_deleted: false,
  });
  return { status: 201, message: "Device make added successfully", data: row };
};

export const updateDeviceMake = async ({ pk_device_make_id, device_make_name }, userId) => {
  const name = String(device_make_name || "").trim();
  const existing = await master_device_make.findOne({ where: { pk_device_make_id, is_deleted: false } });
  if (!existing) return { status: 404, message: "Device make not found" };
  await existing.update({
    device_make_name: name,
    UpdatedBy: userId || null,
    UpdatedDate: new Date(),
  });
  return { status: 200, message: "Device make updated successfully", data: existing };
};

export const deleteDeviceMake = async ({ pk_device_make_id }, userId) => {
  if (!pk_device_make_id || pk_device_make_id <= 0) return { status: 400, message: "Invalid pk_device_make_id" };
  const existing = await master_device_make.findOne({ where: { pk_device_make_id, is_deleted: false } });
  if (!existing) return { status: 404, message: "Device make not found" };
  await existing.update({ is_deleted: true, UpdatedBy: userId || null, UpdatedDate: new Date() });
  return { status: 200, message: "Device make deleted successfully" };
};
