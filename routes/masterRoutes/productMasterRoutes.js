import { Router } from "express";
import { portalAuth } from "../../middleware/portalAuth.js";
import * as ctrl from "../../controller/masterController/productMasterController.js";

const router = Router();
router.use(...portalAuth);

router.get("/GetProductList", ctrl.GetProductList);
router.post("/AddProductData", ctrl.AddProductData);
router.post("/UpdateProductData", ctrl.UpdateProductData);
router.post("/UploadProductCertificate", ctrl.UploadProductCertificate);
router.post("/ProductCertificateList", ctrl.ProductCertificateList);
router.post("/UpdateProductCertificate", ctrl.UpdateProductCertificate);

export default router;
