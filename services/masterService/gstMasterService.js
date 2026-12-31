import { Op, Transaction } from "sequelize";
import { sequelize } from "../../config/db.config.js";
import { Master_GST, store_device_subcategory } from "../../models/index.js";
import { findPage, mapRows } from "../../utils/listPaging.js";

const round2 = (n) => Math.round(n * 100) / 100;

/**
 * Tax percents of a slab. CGST + SGST decide the rate when they are filled; otherwise the IGST does, half as CGST and half as SGST.
 * So an order pays the same total inside the seller's state (cgst + sgst) and to another state (igst).
 */
export const gstSplit = ({ CGST, SGST, IGST }) => {
  const [cgst, sgst, igst] = [CGST, SGST, IGST].map((v) => Number(v || 0));
  if (cgst + sgst > 0) return { cgst, sgst, igst: round2(cgst + sgst) };
  const half = round2(igst / 2);
  return { cgst: half, sgst: round2(igst - half), igst };
};

export const getGstList = async (paging = null) =>
  mapRows(
    await findPage(Master_GST, { where: { IsDeleted: false }, order: [["Pk_gst_id", "ASC"]], raw: true }, paging, ["GST_NAME", "HSN_CODE"]),
    (rows) => rows.map((row) => ({ ...row, IGST: gstSplit(row).igst })),
  );

export const createGst = async ({ GST_NAME, HSN_CODE, CGST, SGST, IGST, EFF_DATE }) => {
  const hsn = String(HSN_CODE || "").trim();
  if (!GST_NAME || !hsn) return { status: 400, message: "GST_NAME and HSN_CODE are required" };

  const { igst } = gstSplit({ CGST, SGST, IGST });
  const dup = await Master_GST.findOne({ where: { IsDeleted: false, HSN_CODE: hsn, IGST: igst } });
  if (dup) return { status: 409, message: "GST slab already exists for this HSN and IGST" };

  const row = await Master_GST.create({
    GST_NAME: String(GST_NAME).trim(),
    HSN_CODE: hsn,
    CGST: Number(CGST || 0),
    SGST: Number(SGST || 0),
    IGST: igst,
    EFF_DATE: EFF_DATE ? new Date(EFF_DATE) : new Date(),
  });
  return { status: 201, message: "GST created successfully", data: row };
};

export const updateGst = async ({ Pk_gst_id, GST_NAME, HSN_CODE, CGST, SGST, IGST, EFF_DATE }) => {
  if (!Pk_gst_id) return { status: 400, message: "Pk_gst_id is required" };
  const hsn = String(HSN_CODE || "").trim();

  const existing = await Master_GST.findOne({ where: { Pk_gst_id, IsDeleted: false } });
  if (!existing) return { status: 404, message: "GST record not found" };

  const { igst } = gstSplit({ CGST: CGST ?? existing.CGST, SGST: SGST ?? existing.SGST, IGST: IGST ?? existing.IGST });
  const dup = await Master_GST.findOne({
    where: { IsDeleted: false, Pk_gst_id: { [Op.ne]: Pk_gst_id }, HSN_CODE: hsn, IGST: igst },
  });
  if (dup) return { status: 409, message: "GST slab already exists" };

  await existing.update({
    GST_NAME: GST_NAME ?? existing.GST_NAME,
    HSN_CODE: hsn || existing.HSN_CODE,
    CGST: CGST !== undefined ? Number(CGST) : existing.CGST,
    SGST: SGST !== undefined ? Number(SGST) : existing.SGST,
    IGST: igst,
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
