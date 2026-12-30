import { sequelize } from "../../config/db.config.js";
import { master_device_make, master_device_make_model, store_device_category, store_device_subcategory } from "../../models/index.js";

/** "AIS 140", "AIS-140" and "ais140" are the same name. */
const plain = (name) => String(name ?? "").toLowerCase().replace(/[^a-z0-9]/g, "");

/**
 * The product is not asked in the device forms; it comes from the model: the product named like the model, else like
 * the make. When there is none, a product with the make's name is added. Live tracking only gets devices that have a
 * product. Call it inside the transaction that saves the device, so a failed save leaves no product behind.
 */
export async function productIdForModel(modelId, transaction) {
  const model = await master_device_make_model.findByPk(modelId, { raw: true, transaction });
  const make = model && (await master_device_make.findByPk(model.fk_device_make_id, { raw: true, transaction }));
  if (!make) throw new Error("Device model not found");

  const find = async () => {
    const products = await store_device_subcategory.findAll({ where: { IsDeleted: 0 }, order: [["pk_device_subcategory_id", "ASC"]], raw: true, transaction });
    const named = (name) => products.find((row) => plain(row.device_subcategory_name) === plain(name));
    const product = named(model.device_model_name) ?? named(make.device_make_name);
    return product ? Number(product.pk_device_subcategory_id) : null;
  };
  const existing = await find();
  if (existing) return existing;

  // Two uploads at the same time must not add the same product twice; the lock ends with the transaction
  await sequelize.query(
    `DECLARE @r int; EXEC @r = sp_getapplock @Resource = 'auto-device-product', @LockMode = 'Exclusive', @LockOwner = 'Transaction', @LockTimeout = 10000;
     IF @r < 0 THROW 50001, 'Another device upload is running, please try again', 1;`,
    { transaction }
  );
  const added = await find();
  if (added) return added;

  const created_date = new Date();
  const categories = await store_device_category.findAll({ where: { IsDeleted: 0 }, raw: true, transaction });
  const category = categories.find((row) => plain(row.device_category_name) === plain(make.device_make_name)) ??
    (await store_device_category.create({ device_category_name: make.device_make_name, created_date, IsDeleted: 0 }, { transaction }));
  const product = await store_device_subcategory.create({
    fk_device_category_id: category.pk_device_category_id, device_subcategory_name: make.device_make_name,
    isState: null, isPlan: null, fk_gst_id: null, device_price: null, created_date, IsDeleted: 0,
  }, { transaction });
  return Number(product.pk_device_subcategory_id);
}
