import { Op, QueryTypes } from "sequelize";
import { sequelize } from "../../config/db.config.js";
import { product_master, company_product_certificate } from "../../models/index.js";
import { saveUploadedAsset } from "../../utils/portalHelpers.js";

const UPLOAD_BASE_URL = process.env.UPLOAD_BASE_URL || "/Uploads";

export const getProductList = async () =>
  product_master.findAll({
    where: { Deleted: 0 },
    attributes: ["ProductId", "Product_Name", "Description"],
    raw: true,
  });

export const addProduct = async ({ Product_Name, Description, CreatedBy }) => {
  const name = String(Product_Name || "").trim();
  if (!name) return { status: 400, message: "Product_Name is required" };
  const dup = await product_master.findOne({ where: { Product_Name: name, Deleted: 0 } });
  if (dup) return { status: 409, message: "Product already exists" };

  const row = await product_master.create({
    Product_Name: name,
    Description: Description || null,
    CreatedBy: String(CreatedBy ?? ""),
    CreatedDate: new Date(),
    Deleted: 0,
  });
  return { status: 201, message: "Product added successfully", data: row };
};

export const updateProduct = async ({ ProductId, Product_Name, Description, UpdatedBy, Deleted }) => {
  const name = String(Product_Name || "").trim();
  if (!ProductId || !name) return { status: 400, message: "ProductId and Product_Name are required" };
  const dup = await product_master.findOne({
    where: { ProductId: { [Op.ne]: ProductId }, Product_Name: name },
  });
  if (dup) return { status: 409, message: "Product already exists" };

  const existing = await product_master.findByPk(ProductId);
  if (!existing) return { status: 404, message: "Product not found" };

  await existing.update({
    Product_Name: name,
    Description: Description ?? existing.Description,
    UpdatedBy: String(UpdatedBy ?? ""),
    UpdatedDate: new Date(),
    Deleted: Deleted !== undefined ? Number(Deleted) : existing.Deleted,
  });
  return { status: 200, message: "Product updated successfully", data: existing };
};

export const addProductCertificate = async (dto, actor) => {
  const path1 = saveUploadedAsset(dto.certificate1_name, "DCertificate", "DCerti", ".pdf") || dto.certificate1_path || "#";
  const path2 = saveUploadedAsset(dto.certificate2_name, "DCertificate", "DCerti", ".pdf") || dto.certificate2_path || "#";

  const row = await company_product_certificate.create({
    company_id: actor.companyId,
    user_id: dto.user_id || actor.userId,
    pk_product_id: Number(dto.pk_product_id),
    pk_issueby_id: Number(dto.pk_issueby_id),
    from_date1: dto.from_date1 ? new Date(dto.from_date1) : null,
    expiry_date1: dto.expiry_date1 ? new Date(dto.expiry_date1) : null,
    from_date2: dto.from_date2 ? new Date(dto.from_date2) : null,
    expiry_date2: dto.expiry_date2 ? new Date(dto.expiry_date2) : null,
    certificate1_path: path1,
    certificate2_path: path2,
    CreatedBy: actor.userId,
    CreatedDate: new Date(),
    Activated: 1,
    Deleted: 0,
  });
  return { status: 201, message: "Product certificate uploaded", data: row };
};

export const getProductCertificateList = async (companyId, targetUserId = null) => {
  const filters = ["cp.Deleted = 0", "cp.Activated = 1", "cp.company_id = :companyId"];
  const replacements = { companyId, uploadBase: UPLOAD_BASE_URL };
  if (targetUserId) {
    filters.push("cp.user_id = :targetUserId");
    replacements.targetUserId = targetUserId;
  }

  return sequelize.query(
    `SELECT cp.product_cert_id, cp.company_id, cp.user_id, cp.pk_product_id, cp.pk_issueby_id,
            p.Product_Name AS ProductName, a.authority_Name AS IssueByName,
            cp.from_date1, cp.expiry_date1, cp.from_date2, cp.expiry_date2,
            CASE WHEN cp.certificate1_path IS NULL OR cp.certificate1_path = '#' THEN NULL ELSE CONCAT(:uploadBase, '/DCertificate/', cp.certificate1_path) END AS certificate1_path,
            CASE WHEN cp.certificate2_path IS NULL OR cp.certificate2_path = '#' THEN NULL ELSE CONCAT(:uploadBase, '/DCertificate/', cp.certificate2_path) END AS certificate2_path
     FROM company_product_certificate cp
     LEFT JOIN product_master p ON cp.pk_product_id = p.ProductId
     LEFT JOIN authority_Master a ON cp.pk_issueby_id = a.authority_Id
     WHERE ${filters.join(" AND ")}`,
    { replacements, type: QueryTypes.SELECT }
  );
};

export const updateProductCertificate = async (dto, actor) => {
  const id = Number(dto.product_cert_id || dto.id);
  const existing = await company_product_certificate.findOne({
    where: { product_cert_id: id, company_id: actor.companyId, Deleted: 0 },
  });
  if (!existing) return { status: 404, message: "Product certificate not found" };

  const path1 = dto.certificate1_name
    ? saveUploadedAsset(dto.certificate1_name, "DCertificate", "DCerti", ".pdf")
    : existing.certificate1_path;
  const path2 = dto.certificate2_name
    ? saveUploadedAsset(dto.certificate2_name, "DCertificate", "DCerti", ".pdf")
    : existing.certificate2_path;

  await existing.update({
    pk_product_id: dto.pk_product_id ?? existing.pk_product_id,
    pk_issueby_id: dto.pk_issueby_id ?? existing.pk_issueby_id,
    from_date1: dto.from_date1 ? new Date(dto.from_date1) : existing.from_date1,
    expiry_date1: dto.expiry_date1 ? new Date(dto.expiry_date1) : existing.expiry_date1,
    from_date2: dto.from_date2 ? new Date(dto.from_date2) : existing.from_date2,
    expiry_date2: dto.expiry_date2 ? new Date(dto.expiry_date2) : existing.expiry_date2,
    certificate1_path: path1,
    certificate2_path: path2,
    UpdatedBy: actor.userId,
    UpdatedDate: new Date(),
  });
  return { status: 200, message: "Product certificate updated", data: existing };
};
