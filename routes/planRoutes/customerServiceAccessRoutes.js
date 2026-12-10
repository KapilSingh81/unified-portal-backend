import { Router } from "express";
import { portalAuth } from "../../middleware/portalAuth.js";
import * as ctrl from "../../controller/planController/customerServiceAccessController.js";

const router = Router();
router.use(...portalAuth);

router.get("/CreateCustomerServiceAccess/:customerId/:serviceId/:profileId", ctrl.CreateCustomerServiceAccess);
router.get("/DeleteCustomerServiceAccess/:customerId/:serviceId/:profileId", ctrl.DeleteCustomerServiceAccess);
router.get("/CustomerServiceAccessList/:customerId", ctrl.CustomerServiceAccessList);

export default router;
