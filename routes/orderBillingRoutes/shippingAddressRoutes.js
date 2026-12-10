import { Router } from "express";
import { portalAuth } from "../../middleware/portalAuth.js";
import * as ctrl from "../../controller/orderBillingController/shippingAddressController.js";

const router = Router();
router.use(...portalAuth);

router.post("/GetShippingAddressList", ctrl.GetShippingAddressList);
router.post("/AddShippingAddress", ctrl.AddShippingAddress);
router.post("/UpdateShippingAddress", ctrl.UpdateShippingAddress);
router.post("/DeleteShippingAddress", ctrl.DeleteShippingAddress);

export default router;
