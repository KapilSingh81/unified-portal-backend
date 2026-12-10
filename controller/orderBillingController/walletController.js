import XLSX from "xlsx";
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
function validCustomerId(value) {
  return value == null || value === "" ||
    (typeof value === "string" && /^[\da-f]{8}-(?:[\da-f]{4}-){3}[\da-f]{12}$/i.test(value));
}

export const GetAccountCustomers = async (req, res) => {
  try {
    return ResponseService.success(res, "Account customers fetched", await svc.getAccountCustomers(req.actor));
  } catch (err) {
    return ResponseService.error(res, err.message);
  }
};

export const ExportAccountTransactions = async (req, res) => {
  try {
    if (!validCustomerId(req.body?.CustomerId)) return ResponseService.badRequest(res, "Invalid customer");
    const { Data } = await svc.getCustomerTransactions(req.body, req.actor, { exportAll: true });
    const rows = Data.map((r, i) => [
      i + 1, r.transaction_time ? new Date(r.transaction_time) : null, r.org_name || r.first_name || "",
      r.credit_amount ?? r.amount ?? null, r.transaction_status, r.entry_status, r.description, r.transaction_id,
    ]);
    const workbook = XLSX.utils.book_new();
    const worksheet = XLSX.utils.aoa_to_sheet([
      ["S.No.", "Transaction Date", "Name", "Amount", "Payment Status", "Action Status", "Description", "Transaction ID"],
      ...rows,
    ], { cellDates: true });
    XLSX.utils.book_append_sheet(workbook, worksheet, "Accounts");
    return res.attachment("accounts.xlsx").send(XLSX.write(workbook, { bookType: "xlsx", type: "buffer" }));
  } catch (err) {
    return ResponseService.error(res, err.message);
  }
};

export const GetCustomerTransactions = async (req, res) => {
  try {
    if (!validCustomerId(req.body?.CustomerId)) return ResponseService.badRequest(res, "Invalid customer");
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
