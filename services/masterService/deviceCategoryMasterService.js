import { Op, Transaction } from "sequelize";
import { sequelize } from "../../config/db.config.js";
import { store_device_category, store_device_subcategory } from "../../models/index.js";
import { findPage } from "../../utils/listPaging.js";

export const getDeviceCategoryList = async (paging = null) =>
  findPage(store_device_category, {
    where: { IsDeleted: 0 }, order: [["pk_device_category_id", "ASC"]], raw: true,
  }, paging, ["device_category_name"]);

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

  const existing = await store_device_category.findOne({ where: { pk_device_category_id, IsDeleted: 0 } });
  if (!existing) return { status: 404, message: "Device category not found" };

  await existing.update({ device_category_name: name, updated_date: new Date() });
  return { status: 200, message: "Device category updated successfully", data: existing };
};

export const deleteDeviceCategory = async ({ pk_device_category_id } = {}) => {
  const id = Number(pk_device_category_id);
  if (!Number.isSafeInteger(id) || id < 1) return { status: 400, message: "Invalid product type ID" };

  return sequelize.transaction({ isolationLevel: Transaction.ISOLATION_LEVELS.SERIALIZABLE }, async (transaction) => {
    const where = { pk_device_category_id: id, IsDeleted: 0 };
    const category = await store_device_category.findOne({ where, attributes: ["pk_device_category_id"], transaction });
    if (!category) return { status: 404, message: "Product type not found" };

    const inUse = await store_device_subcategory.findOne({
      where: { fk_device_category_id: id, IsDeleted: 0 },
      attributes: ["pk_device_subcategory_id"],
      transaction,
    });
    if (inUse) return { status: 409, message: "This product type is in use by a product" };

    const now = new Date();
    await store_device_category.update({ IsDeleted: 1, deleted_date: now, updated_date: now }, { where, transaction });
    return { status: 200, message: "Product type deleted" };
  });
};
