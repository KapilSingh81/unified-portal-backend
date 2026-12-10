import { Op } from "sequelize";
import { store_device_category } from "../../models/index.js";

export const getDeviceCategoryList = async () =>
  store_device_category.findAll({ where: { IsDeleted: 0 }, raw: true });

export const addDeviceCategory = async ({ device_category_name }) => {
  const name = String(device_category_name || "").trim();
  if (!name) return { status: 400, message: "device_category_name is required" };
  const dup = await store_device_category.findOne({ where: { device_category_name: name, IsDeleted: 0 } });
  if (dup) return { status: 409, message: "Device category already exists" };

  const row = await store_device_category.create({
    device_category_name: name,
    created_date: new Date(),
    IsDeleted: 0,
  });
  return { status: 201, message: "Device category added successfully", data: row };
};

export const updateDeviceCategory = async ({ pk_device_category_id, device_category_name }) => {
  const name = String(device_category_name || "").trim();
  if (!pk_device_category_id || !name) {
    return { status: 400, message: "pk_device_category_id and device_category_name are required" };
  }
  const dup = await store_device_category.findOne({
    where: { pk_device_category_id: { [Op.ne]: pk_device_category_id }, device_category_name: name },
  });
  if (dup) return { status: 409, message: "Device category already exists" };

  const existing = await store_device_category.findByPk(pk_device_category_id);
  if (!existing) return { status: 404, message: "Device category not found" };

  await existing.update({ device_category_name: name, updated_date: new Date() });
  return { status: 200, message: "Device category updated successfully", data: existing };
};
