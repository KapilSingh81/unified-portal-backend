import { DRIVER_MENU } from "../../utils/permission.js";
import { Router } from "express";
import { portalAuth } from "../../middleware/portalAuth.js";
import { requireMenuPermission } from "../../middleware/requireMenuPermission.js";
import { handleDriver, licenceLookup } from "../../controller/masterController/driverMasterController.js";

const router = Router();
router.use(...portalAuth);
const allow = flag => requireMenuPermission([DRIVER_MENU], flag, "Inventory Section");

router.get("/getDriverMasterList", allow("can_view"), handleDriver("list"));
router.get("/getDriverMaster", allow("can_edit"), handleDriver("detail"));
router.post("/AddDriverMaster", allow("can_add"), handleDriver("add"));
router.post("/UpdateDriverMaster", allow("can_edit"), handleDriver("update"));
router.post("/DeleteDriverMaster", allow("can_delete"), handleDriver("delete"));

router.get("/dl/config", allow("can_add"), licenceLookup("getDlConfig"));
router.post("/dl/create-order", allow("can_add"), licenceLookup("createLookupOrder"));
router.post("/dl/verify-fetch", allow("can_add"), licenceLookup("verifyAndFetch"));

export default router;
