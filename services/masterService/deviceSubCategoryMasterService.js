import { Op, Transaction } from "sequelize";
import { sequelize } from "../../config/db.config.js";
import { store_device_category, store_device_subcategory, Master_GST, portal_device_master, customer_plan_master, customer_plan_master_default } from "../../models/index.js";
import { mapRows, queryPage } from "../../utils/listPaging.js";

export const getDeviceSubCategoryList = async ({ fk_device_category_id = 0 } = {}, paging = null) => {
  const catFilter = Number(fk_device_category_id) > 0 ? "AND e.fk_device_category_id = :catId" : "";
  const result = await queryPage(
    `SELECT e.pk_device_subcategory_id, e.fk_device_category_id, s.device_category_name,
            e.device_subcategory_name, e.IsDeleted, e.isPlan, e.isState, e.fk_gst_id, e.device_price, g.GST_NAME, g.HSN_CODE
     FROM store_device_subcategory e
     INNER JOIN store_device_category s ON e.fk_device_category_id = s.pk_device_category_id
     LEFT JOIN Master_GST g ON e.fk_gst_id = g.Pk_gst_id
     WHERE e.IsDeleted = 0 ${catFilter}`,
    {
      orderBy: "pk_device_subcategory_id",
      searchIn: ["device_category_name", "device_subcategory_name", "GST_NAME", "HSN_CODE"],
      replacements: { catId: Number(fk_device_category_id || 0) },
    },
    paging
  );
  const gsts = await Master_GST.findAll({ raw: true });
  const gstMap = new Map(gsts.map((g) => [String(g.Pk_gst_id), g]));
  return mapRows(result, (rows) => rows.map((r) => ({ ...r, gstlsit: gstMap.get(String(r.fk_gst_id)) || null })));
};

async function canUseGst(id, transaction) {
  return Number(id || 0) === 0 || Boolean(await Master_GST.findOne({
    where: { Pk_gst_id: Number(id), IsDeleted: false }, attributes: ["Pk_gst_id"], transaction,
  }));
}

/** Only the name is entered. HSN, rate, State and Plan are saved as NULL. */
export const addDeviceSubCategory = async ({ fk_device_category_id, device_subcategory_name }) => {
  const name = String(device_subcategory_name || "").trim();
  if (!fk_device_category_id || !name) {
    return { status: 400, message: "fk_device_category_id and device_subcategory_name are required" };
  }

  return sequelize.transaction({ isolationLevel: Transaction.ISOLATION_LEVELS.SERIALIZABLE }, async (transaction) => {
    const category = await store_device_category.findOne({
      where: { pk_device_category_id: Number(fk_device_category_id), IsDeleted: 0 },
      attributes: ["pk_device_category_id"],
      transaction,
    });
    if (!category) return { status: 404, message: "Product type not found" };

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
      isState: null,
      isPlan: null,
      fk_gst_id: null,
      device_price: null,
      created_date: new Date(),
      IsDeleted: 0,
    });
    return { status: 201, message: "Device subcategory added successfully", data: row };
  });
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
  if (device_price !== undefined && !(Number(device_price) > 0)) return { status: 400, message: "device_price must be greater than 0" };

  return sequelize.transaction({ isolationLevel: Transaction.ISOLATION_LEVELS.SERIALIZABLE }, async (transaction) => {
    if (fk_gst_id !== undefined && !(await canUseGst(fk_gst_id, transaction))) return { status: 400, message: "Select an active HSN code" };
    const dup = await store_device_subcategory.findOne({
      where: { pk_device_subcategory_id: { [Op.ne]: pk_device_subcategory_id }, device_subcategory_name: name },
    });
    if (dup) return { status: 409, message: "Device subcategory already exists" };

    const existing = await store_device_subcategory.findOne({ where: { pk_device_subcategory_id, IsDeleted: 0 }, transaction });
    if (!existing) return { status: 404, message: "Device subcategory not found" };

    await existing.update({
      device_subcategory_name: name,
      isPlan: isPlan !== undefined ? Boolean(isPlan) : existing.isPlan,
      isState: isState !== undefined ? Boolean(isState) : existing.isState,
      fk_gst_id: fk_gst_id !== undefined ? Number(fk_gst_id) : existing.fk_gst_id,
      device_price: device_price !== undefined ? Number(device_price) : existing.device_price,
      updated_date: new Date(),
    });
    return { status: 200, message: "Device subcategory updated successfully", data: existing };
  });
};

export const deleteDeviceSubCategory = async ({ pk_device_subcategory_id } = {}) => {
  const id = Number(pk_device_subcategory_id);
  if (!Number.isSafeInteger(id) || id < 1) return { status: 400, message: "Invalid product ID" };

  return sequelize.transaction({ isolationLevel: Transaction.ISOLATION_LEVELS.SERIALIZABLE }, async (transaction) => {
    const where = { pk_device_subcategory_id: id, IsDeleted: 0 };
    const product = await store_device_subcategory.findOne({ where, attributes: ["pk_device_subcategory_id"], transaction });
    if (!product) return { status: 404, message: "Product not found" };

    const device = await portal_device_master.findOne({
      where: { fk_device_type_id: id, is_deleted: false }, attributes: ["device_id"], transaction,
    });
    if (device) return { status: 409, message: "This product is in use by a device" };

    const planOptions = {
      where: { fk_device_subcategory_id: id, is_deleted: false, is_active: true },
      attributes: ["pk_plan_id"],
      transaction,
    };
    const plan = await customer_plan_master.findOne(planOptions) ?? await customer_plan_master_default.findOne(planOptions);
    if (plan) return { status: 409, message: "This product is in use by an active plan" };

    const now = new Date();
    await store_device_subcategory.update({ IsDeleted: 1, deleted_date: now, updated_date: now }, { where, transaction });
    return { status: 200, message: "Product deleted" };
  });
};
