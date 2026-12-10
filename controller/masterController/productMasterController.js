import ResponseService from "../../utils/httpService.js";
import { respond } from "../../utils/portalHelpers.js";
import * as svc from "../../services/masterService/productMasterService.js";

/** Lists active products. */
export const GetProductList = async (_req, res) => {
  try {
    return ResponseService.success(res, "Products fetched successfully", await svc.getProductList());
  } catch (err) {
    return ResponseService.error(res, err.message);
  }
};

/** Creates a product master record. */
export const AddProductData = async (req, res) => {
  try {
    return respond(res, await svc.addProduct({ ...req.body, CreatedBy: req.body.CreatedBy ?? req.actor.userId }));
  } catch (err) {
    return ResponseService.error(res, err.message);
  }
};

/** Updates a product master record. */
export const UpdateProductData = async (req, res) => {
  try {
    return respond(res, await svc.updateProduct({ ...req.body, UpdatedBy: req.body.UpdatedBy ?? req.actor.userId }));
  } catch (err) {
    return ResponseService.error(res, err.message);
  }
};

/** Uploads/adds a company product certificate. */
export const UploadProductCertificate = async (req, res) => {
  try {
    return respond(res, await svc.addProductCertificate(req.body, req.actor));
  } catch (err) {
    return ResponseService.error(res, err.message);
  }
};

/** Lists product certificates for a company or target user. */
export const ProductCertificateList = async (req, res) => {
  try {
    const companyId = req.body.companyId || req.query.companyId || req.actor.companyId;
    const targetUserId = req.body.userId || req.query.userId || null;
    const data = await svc.getProductCertificateList(companyId, targetUserId);
    return ResponseService.success(res, "Product certificates fetched successfully", data);
  } catch (err) {
    return ResponseService.error(res, err.message);
  }
};

/** Updates a company product certificate. */
export const UpdateProductCertificate = async (req, res) => {
  try {
    return respond(res, await svc.updateProductCertificate(req.body, req.actor));
  } catch (err) {
    return ResponseService.error(res, err.message);
  }
};
