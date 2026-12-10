import { Router } from "express";
import { checkMenuAccess, portalAuth } from "../../middleware/portalAuth.js";
import * as ctrl from "../../controller/orderBillingController/walletController.js";

const router = Router();
router.use(...portalAuth);

router.post("/CreateUserWallet", ctrl.CreateUserWallet);
router.post("/AddMoneyWallet", ctrl.AddMoneyWallet);
router.post("/UseMoneyWallet", ctrl.UseMoneyWallet);
router.get("/GetUserWallet", ctrl.GetUserWallet);
router.get("/GetUserWalletLedger", ctrl.GetUserWalletLedger);
router.post("/GetCustomerTransactions", ctrl.GetCustomerTransactions);
router.get("/GetAccountCustomers", checkMenuAccess("Accounts"), ctrl.GetAccountCustomers);
router.post("/ExportAccountTransactions", checkMenuAccess("Accounts"), ctrl.ExportAccountTransactions);
router.post("/AssignCustomerPoint", ctrl.AssignCustomerPoint);

export default router;
