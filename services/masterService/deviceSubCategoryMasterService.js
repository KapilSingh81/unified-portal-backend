import { Op, QueryTypes } from "sequelize";
import { sequelize } from "../../config/db.config.js";
import { store_device_subcategory, Master_GST } from "../../models/index.js";

export const getDeviceSubCategoryList = async ({ fk_device_category_id = 0 } = {}) => {
  const catFilter = Number(fk_device_category_id) > 0 ? "AND e.fk_device_category_id = :catId" : "";
  const rows = await sequelize.query(
    `SELECT e.pk_device_subcategory_id, e.fk_device_category_id, s.device_category_name,
            e.device_subcategory_name, e.IsDeleted, e.isPlan, e.isState, e.fk_gst_id, e.device_price
     FROM store_device_subcategory e
     INNER JOIN store_device_category s ON e.fk_device_category_id = s.pk_device_category_id
     WHERE e.IsDeleted = 0 ${catFilter}`,
    { replacements: { catId: Number(fk_device_category_id || 0) }, type: QueryTypes.SELECT }
  );
  const gsts = await Master_GST.findAll({ raw: true });
  const gstMap = new Map(gsts.map((g) => [String(g.Pk_gst_id), g]));
  return rows.map((r) => ({ ...r, gstlsit: gstMap.get(String(r.fk_gst_id)) || null }));
};

export const addDeviceSubCategory = async ({
  fk_device_category_id,
  device_subcategory_name,
  isState = false,
  isPlan = false,
  fk_gst_id = 0,
  device_price,
}) => {
  const name = String(device_subcategory_name || "").trim();
  if (!fk_device_category_id || !name) {
    return { status: 400, message: "fk_device_category_id and device_subcategory_name are required" };
  }
  if (!(Number(device_price) > 0)) return { status: 400, message: "device_price must be greater than 0" };
  if (!isState && isPlan) return { status: 409, message: "State is required for Plan !" };

  const dup = await store_device_subcategory.findOne({
    where: {
      fk_device_category_id: Number(fk_device_category_id),
      device_subcategory_name: name,
      IsDeleted: 0,
    },
  });
  if (dup) return { status: 409, message: "Device subcategory already exists" };

  const row = await store_device_subcategory.create({
    fk_device_category_id: Number(fk_device_category_id),
    device_subcategory_name: name,
    isState: Boolean(isState),
    isPlan: Boolean(isPlan),
    fk_gst_id: Number(fk_gst_id || 0),
    device_price: Number(device_price),
    created_date: new Date(),
    IsDeleted: 0,
  });
  return { status: 201, message: "Device subcategory added successfully", data: row };
};

export const updateDeviceSubCategory = async ({
  pk_device_subcategory_id,
  device_subcategory_name,
  isPlan,
  isState,
  fk_gst_id,
  device_price,
}) => {
  const name = String(device_subcategory_name || "").trim();
  if (!pk_device_subcategory_id || !name) {
    return { status: 400, message: "pk_device_subcategory_id and device_subcategory_name are required" };
  }
  if (!(Number(device_price) > 0)) return { status: 400, message: "device_price must be greater than 0" };

  const dup = await store_device_subcategory.findOne({
    where: { pk_device_subcategory_id: { [Op.ne]: pk_device_subcategory_id }, device_subcategory_name: name },
  });
  if (dup) return { status: 409, message: "Device subcategory already exists" };

  const existing = await store_device_subcategory.findByPk(pk_device_subcategory_id);
  if (!existing) return { status: 404, message: "Device subcategory not found" };

  await existing.update({
    device_subcategory_name: name,
    isPlan: isPlan !== undefined ? Boolean(isPlan) : existing.isPlan,
    isState: isState !== undefined ? Boolean(isState) : existing.isState,
    fk_gst_id: fk_gst_id !== undefined ? Number(fk_gst_id) : existing.fk_gst_id,
    device_price: Number(device_price),
    updated_date: new Date(),
  });
  return { status: 200, message: "Device subcategory updated successfully", data: existing };
};
