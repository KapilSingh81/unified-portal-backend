import { Op, Transaction } from "sequelize";
import { sequelize } from "../../config/db.config.js";
import { Master_GST, store_device_subcategory } from "../../models/index.js";

export const getGstList = async () => Master_GST.findAll({ where: { IsDeleted: false }, raw: true });

export const createGst = async ({ GST_NAME, HSN_CODE, CGST, SGST, IGST, EFF_DATE }) => {
  const hsn = String(HSN_CODE || "").trim();
  if (!GST_NAME || !hsn) return { status: 400, message: "GST_NAME and HSN_CODE are required" };

  const dup = await Master_GST.findOne({ where: { IsDeleted: false, HSN_CODE: hsn, IGST: Number(IGST || 0) } });
  if (dup) return { status: 409, message: "GST slab already exists for this HSN and IGST" };

  const row = await Master_GST.create({
    GST_NAME: String(GST_NAME).trim(),
    HSN_CODE: hsn,
    CGST: Number(CGST || 0),
    SGST: Number(SGST || 0),
    IGST: Number(IGST || 0),
    EFF_DATE: EFF_DATE ? new Date(EFF_DATE) : new Date(),
  });
  return { status: 201, message: "GST created successfully", data: row };
};

export const updateGst = async ({ Pk_gst_id, GST_NAME, HSN_CODE, CGST, SGST, IGST, EFF_DATE }) => {
  if (!Pk_gst_id) return { status: 400, message: "Pk_gst_id is required" };
  const hsn = String(HSN_CODE || "").trim();

  const dup = await Master_GST.findOne({
    where: { IsDeleted: false, Pk_gst_id: { [Op.ne]: Pk_gst_id }, HSN_CODE: hsn, IGST: Number(IGST || 0) },
  });
  if (dup) return { status: 409, message: "GST slab already exists" };

  const existing = await Master_GST.findOne({ where: { Pk_gst_id, IsDeleted: false } });
  if (!existing) return { status: 404, message: "GST record not found" };

  await existing.update({
    GST_NAME: GST_NAME ?? existing.GST_NAME,
    HSN_CODE: hsn || existing.HSN_CODE,
    CGST: CGST !== undefined ? Number(CGST) : existing.CGST,
    SGST: SGST !== undefined ? Number(SGST) : existing.SGST,
    IGST: IGST !== undefined ? Number(IGST) : existing.IGST,
    EFF_DATE: EFF_DATE ? new Date(EFF_DATE) : existing.EFF_DATE,
  });
  return { status: 200, message: "GST updated successfully", data: existing };
};

export const deleteGst = async ({ Pk_gst_id } = {}) => {
  const id = Number(Pk_gst_id);
  if (!Number.isSafeInteger(id) || id < 1) return { status: 400, message: "Invalid HSN record ID" };

  return sequelize.transaction({ isolationLevel: Transaction.ISOLATION_LEVELS.SERIALIZABLE }, async (transaction) => {
    const where = { Pk_gst_id: id, IsDeleted: false };
    const record = await Master_GST.findOne({ where, attributes: ["Pk_gst_id"], transaction });
    if (!record) return { status: 404, message: "HSN record not found" };

    const product = await store_device_subcategory.findOne({
      where: { fk_gst_id: id, IsDeleted: 0 },
      attributes: ["pk_device_subcategory_id"],
      transaction,
    });
    if (product) return { status: 409, message: "This HSN code is in use by an active product" };

    const [updated] = await Master_GST.update({ IsDeleted: true, deleted_date: new Date() }, { where, transaction });
    if (updated !== 1) return { status: 409, message: "HSN record changed. Refresh the list and try again." };
    return { status: 200, message: "HSN record deleted" };
  });
};
