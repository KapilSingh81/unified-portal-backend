import { Router } from "express";
import { portalAuth } from "../../middleware/portalAuth.js";
import * as ctrl from "../../controller/orderBillingController/walletController.js";

const router = Router();
router.use(...portalAuth);

router.post("/CreateUserWallet", ctrl.CreateUserWallet);
router.post("/AddMoneyWallet", ctrl.AddMoneyWallet);
router.post("/UseMoneyWallet", ctrl.UseMoneyWallet);
router.get("/GetUserWallet", ctrl.GetUserWallet);
router.get("/GetUserWalletLedger", ctrl.GetUserWalletLedger);
router.post("/GetCustomerTransactions", ctrl.GetCustomerTransactions);
router.post("/AssignCustomerPoint", ctrl.AssignCustomerPoint);

export default router;
