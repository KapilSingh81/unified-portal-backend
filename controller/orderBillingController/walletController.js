import ResponseService from "../../utils/httpService.js";
import { respond } from "../../utils/portalHelpers.js";
import * as svc from "../../services/orderBillingService/walletService.js";

/** Initializes a wallet for the authenticated user. */
export const CreateUserWallet = async (req, res) => {
  try {
    return respond(res, await svc.createUserWallet(req.actor));
  } catch (err) {
    return ResponseService.error(res, err.message);
  }
};

/** Credits funds to the user's wallet. */
export const AddMoneyWallet = async (req, res) => {
  try {
    return respond(res, await svc.addMoneyWallet(req.body, req.actor));
  } catch (err) {
    return ResponseService.error(res, err.message);
  }
};

/** Debits funds from the user's wallet. */
export const UseMoneyWallet = async (req, res) => {
  try {
    return respond(res, await svc.useMoneyWallet(req.body, req.actor));
  } catch (err) {
    return ResponseService.error(res, err.message);
  }
};

/** Fetches current user wallet balance and metadata. */
export const GetUserWallet = async (req, res) => {
  try {
    return ResponseService.success(res, "User wallet fetched", await svc.getUserWallet(req.actor));
  } catch (err) {
    return ResponseService.error(res, err.message);
  }
};

/** Fetches full wallet transaction ledger for the user. */
export const GetUserWalletLedger = async (req, res) => {
  try {
    const data = await svc.getUserWalletLedger(req.actor);
    if (!data) return ResponseService.notFound(res, "Wallet not found");
    return ResponseService.success(res, "Wallet ledger fetched", data);
  } catch (err) {
    return ResponseService.error(res, err.message);
  }
};

/** Lists filtered wallet transactions for customers. */
export const GetCustomerTransactions = async (req, res) => {
  try {
    return ResponseService.success(res, "Wallet transactions fetched", await svc.getCustomerTransactions(req.body, req.actor));
  } catch (err) {
    return ResponseService.error(res, err.message);
  }
};

/** Assigns reward/credit points to a customer wallet. */
export const AssignCustomerPoint = async (req, res) => {
  try {
    return respond(res, await svc.assignCustomerPoint(req.body, req.actor));
  } catch (err) {
    return ResponseService.error(res, err.message);
  }
};
