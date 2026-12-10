import crypto from "crypto";
import { QueryTypes } from "sequelize";
import { sequelize } from "../../config/db.config.js";
import {
  userModel,
  user_profile,
  user_wallets,
  user_wallet_transactions,
  PaymentGatewayInfos,
} from "../../models/index.js";

const round2 = (n) => Math.round((Number(n) + Number.EPSILON) * 100) / 100;

export const createUserWallet = async (actor) => {
  const existing = await user_wallets.findOne({ where: { user_id: actor.userId }, raw: true });
  if (existing) return { status: 200, message: "Wallet already exists", data: existing };
  const now = new Date();
  const wallet = await user_wallets.create({
    wallet_id: crypto.randomUUID(),
    company_id: actor.companyId,
    user_id: actor.userId,
    wallet_balance: 0,
    wallet_currency: "INR",
    wallet_status: "active",
    created_at: now,
    updated_at: now,
  });
  return { status: 201, message: "Wallet created successfully", data: wallet };
};

export const addMoneyWallet = async (reqBody, actor) => {
  const amount = Number(reqBody.credit_amount || 0);
  if (!(amount > 0) || amount > 100000) return { status: 400, message: "credit_amount must be between 1 and 100000" };

  const wallet = await user_wallets.findOne({ where: { user_id: actor.userId, wallet_status: "active" } });
  if (!wallet) return { status: 404, message: "Active wallet not found" };

  const userInfo = await userModel.findByPk(actor.userId, { raw: true });
  const parentProfile = userInfo?.parentId
    ? await user_profile.findOne({ where: { user_id: userInfo.parentId }, raw: true })
    : null;

  if (!actor.isAdmin && (!parentProfile || !parentProfile.razor_pay_code)) {
    return { status: 400, message: "Parent Razorpay configuration not found" };
  }

  const now = new Date();
  const txnId = crypto.randomUUID();
  const info = reqBody.infoDto || {};
  const statusUpper = String(info.Status || "PENDING").toUpperCase();

  await sequelize.transaction(async (transaction) => {
    await user_wallet_transactions.create(
      {
        transaction_id: txnId,
        company_id: actor.companyId,
        wallet_id: wallet.wallet_id,
        transaction_type: "CREDIT",
        amount,
        description: reqBody.description || "Wallet topup",
        transaction_time: now,
        post_by: actor.userId,
        posted_by: actor.userId,
        posted_date: now,
        transaction_status: statusUpper,
        entry_status: actor.isAdmin ? "APPROVED" : "PENDING",
        razorpay_key: parentProfile?.razor_pay_code || null,
        receiver_user_id: userInfo?.parentId || null,
      },
      { transaction }
    );

    if (actor.isAdmin && statusUpper === "SUCCESS") {
      await wallet.update({ wallet_balance: round2(Number(wallet.wallet_balance) + amount), updated_at: now }, { transaction });
    }

    if (info.PaymentId || info.OrderId) {
      await PaymentGatewayInfos.create(
        {
          Id: crypto.randomUUID(),
          TransactionId: txnId,
          GatewayName: info.GatewayName || "Razorpay",
          PaymentId: info.PaymentId || "",
          OrderId: info.OrderId || "",
          Status: statusUpper,
          Signature: info.Signature || "",
          RawResponse: info.RawResponse || "",
          CreatedAt: now,
          razorpay_key: parentProfile?.razor_pay_code || null,
        },
        { transaction }
      );
    }
  });

  return { status: 201, message: "Wallet credit recorded", data: { transaction_id: txnId } };
};

export const useMoneyWallet = async (reqBody, actor) => {
  const customerId = reqBody.customer_id || reqBody.user_id || actor.userId;
  const wallet = await user_wallets.findOne({ where: { user_id: customerId, wallet_status: "active" } });
  const amount = Number(reqBody.credit_amount || 0);
  if (!wallet) return { status: 404, message: "Active wallet not found" };
  if (Number(wallet.wallet_balance) < amount) return { status: 400, message: "Insufficient wallet balance" };

  const now = new Date();
  const txnId = crypto.randomUUID();
  const info = reqBody.infoDto || {};

  await sequelize.transaction(async (transaction) => {
    await wallet.update({ wallet_balance: round2(Number(wallet.wallet_balance) - amount), updated_at: now }, { transaction });
    await user_wallet_transactions.create(
      {
        transaction_id: txnId,
        company_id: wallet.company_id,
        wallet_id: wallet.wallet_id,
        transaction_type: "debit",
        amount,
        description: reqBody.description || "Wallet debit",
        transaction_time: now,
        post_by: customerId,
        transaction_status: String(info.Status || "SUCCESS").toUpperCase(),
      },
      { transaction }
    );
    if (info.PaymentId || info.OrderId) {
      await PaymentGatewayInfos.create(
        {
          Id: crypto.randomUUID(),
          TransactionId: txnId,
          GatewayName: info.GatewayName || "Razorpay",
          PaymentId: info.PaymentId || "",
          OrderId: info.OrderId || "",
          Status: String(info.Status || "SUCCESS"),
          Signature: info.Signature || "",
          RawResponse: info.RawResponse || "",
          CreatedAt: now,
        },
        { transaction }
      );
    }
  });

  return { status: 200, message: "Wallet debited successfully", data: { transaction_id: txnId } };
};

export const getUserWallet = async (actor) => {
  const [wallet, user] = await Promise.all([
    user_wallets.findOne({ where: { user_id: actor.userId }, raw: true }),
    userModel.findByPk(actor.userId, { raw: true }),
  ]);
  const [parentUser, parentProfile] = user?.parentId
    ? await Promise.all([
        userModel.findByPk(user.parentId, { raw: true }),
        user_profile.findOne({ where: { user_id: user.parentId }, raw: true }),
      ])
    : [null, null];

  const rzpKey = parentProfile?.razor_pay_code || "";
  const isValidKey = /^rzp_(test|live)_[A-Za-z0-9]{14,}$/.test(rzpKey);

  return {
    wallet,
    receiver_Name: parentProfile?.org_name || parentUser?.first_name || "",
    razorpay_key: rzpKey,
    is_valid_razorpay_key: isValidKey,
  };
};

export const getUserWalletLedger = async (actor) => {
  const wallet = await user_wallets.findOne({ where: { user_id: actor.userId }, raw: true });
  if (!wallet) return null;
  const [user, profile] = await Promise.all([
    userModel.findByPk(actor.userId, { attributes: ["first_name", "last_name"], raw: true }),
    user_profile.findOne({ where: { user_id: actor.userId }, attributes: ["org_name"], raw: true }),
  ]);

  const txns = await sequelize.query(
    `SELECT t.*, CONCAT(u.first_name, ' ', ISNULL(u.last_name, '')) AS post_by_name, up.org_name AS post_by_org
     FROM user_wallet_transactions t
     LEFT JOIN user_master u ON t.post_by = u.id
     LEFT JOIN user_profile up ON u.id = up.user_id
     WHERE t.wallet_id = :walletId
     ORDER BY t.transaction_time DESC`,
    { replacements: { walletId: wallet.wallet_id }, type: QueryTypes.SELECT }
  );

  return {
    ...wallet,
    user_name: profile?.org_name || `${user?.first_name || ""} ${user?.last_name || ""}`.trim(),
    Wallet_transaction: txns,
  };
};

export const getAccountCustomers = async (actor) => sequelize.query(
  `SELECT DISTINCT u.id, COALESCE(NULLIF(up.org_name,''), NULLIF(TRIM(CONCAT(u.first_name,' ',u.last_name)),''),u.user_name) AS label
   FROM user_wallet_transactions t
   JOIN user_master u ON u.id=t.posted_by
   LEFT JOIN user_profile up ON up.user_id=u.id
   WHERE t.transaction_type='CREDIT' AND t.receiver_user_id = :userId
     AND (:isSuperAdmin = 1 OR t.company_id = :companyId)
   ORDER BY label`,
  { replacements: { userId: actor.userId, isSuperAdmin: Number(actor.isSuperAdmin), companyId: actor.companyId }, type: QueryTypes.SELECT },
);

export const getCustomerTransactions = async (reqBody, actor, { exportAll = false } = {}) => {
  const page = Math.max(1, Number(reqBody.PageNumber) || 1);
  const pageSize = Math.max(1, Math.min(200, Number(reqBody.PageSize) || 20));
  const offset = (page - 1) * pageSize;

  const filters = ["t.transaction_type = 'CREDIT'", "t.receiver_user_id = :userId"];
  const replacements = { userId: actor.userId, offset, pageSize };

  if (!actor.isSuperAdmin) {
    filters.push("t.company_id = :companyId");
    replacements.companyId = actor.companyId;
  }
  if (reqBody.CustomerId) {
    filters.push("t.posted_by = :customerId");
    replacements.customerId = reqBody.CustomerId;
  }
  if (reqBody.filter_key) {
    filters.push("t.entry_status = :entryStatus");
    replacements.entryStatus = reqBody.filter_key;
  }
  if (reqBody.FromDate && reqBody.ToDate) {
    filters.push("t.transaction_time >= :fromDate AND t.transaction_time < DATEADD(DAY, 1, CAST(:toDate AS DATE))");
    replacements.fromDate = reqBody.FromDate;
    replacements.toDate = reqBody.ToDate;
  }
  if (reqBody.Search && String(reqBody.Search).trim()) {
    filters.push("(ISNULL(u.first_name, '') LIKE :q OR ISNULL(up.org_name, '') LIKE :q OR t.description LIKE :q OR t.transaction_status LIKE :q)");
    replacements.q = `%${String(reqBody.Search).trim()}%`;
  }
  const whereSql = filters.join(" AND ");

  const [countRow] = await sequelize.query(
    `SELECT COUNT(*) AS TotalCount
     FROM user_wallet_transactions t
     LEFT JOIN user_master u ON t.posted_by = u.id
     LEFT JOIN user_profile up ON u.id = up.user_id
     WHERE ${whereSql}`,
    { replacements, type: QueryTypes.SELECT }
  );

  const rows = await sequelize.query(
    `SELECT t.*, u.first_name, up.org_name
     FROM user_wallet_transactions t
     LEFT JOIN user_master u ON t.posted_by = u.id
     LEFT JOIN user_profile up ON u.id = up.user_id
     WHERE ${whereSql}
     ORDER BY t.transaction_time DESC, t.transaction_id DESC
     ${exportAll ? "" : "OFFSET :offset ROWS FETCH NEXT :pageSize ROWS ONLY"}`,
    { replacements, type: QueryTypes.SELECT }
  );

  return { Data: rows, TotalCount: countRow?.TotalCount || 0, PageNumber: page, PageSize: pageSize };
};

export const assignCustomerPoint = async ({ transId, action_name }, actor) => {
  const action = String(action_name || "").toUpperCase();
  if (!["APPROVED", "REJECTED"].includes(action)) {
    return { status: 400, message: "action_name must be APPROVED or REJECTED" };
  }

  const txn = await user_wallet_transactions.findOne({
    where: { transaction_id: transId, receiver_user_id: actor.userId },
  });
  if (!txn) return { status: 404, message: "Transaction not found" };
  if (String(txn.transaction_status).toUpperCase() !== "SUCCESS" || String(txn.entry_status).toUpperCase() !== "PENDING") {
    return { status: 400, message: "Transaction is not eligible for approval/rejection" };
  }

  const approverWallet = await user_wallets.findOne({ where: { user_id: actor.userId } });
  const requesterWallet = await user_wallets.findByPk(txn.wallet_id);
  if (!approverWallet || !requesterWallet) return { status: 404, message: "Wallet not found" };
  if (action === "APPROVED" && Number(approverWallet.wallet_balance) < Number(txn.amount)) {
    return { status: 400, message: "Insufficient balance in approver wallet" };
  }

  const now = new Date();
  await sequelize.transaction(async (transaction) => {
    await txn.update({ entry_status: action, action_by: actor.userId, action_date: now }, { transaction });
    if (action === "APPROVED") {
      const amt = Number(txn.amount);
      await requesterWallet.update({ wallet_balance: round2(Number(requesterWallet.wallet_balance) + amt), updated_at: now }, { transaction });
      await approverWallet.update({ wallet_balance: round2(Number(approverWallet.wallet_balance) - amt), updated_at: now }, { transaction });
      await user_wallet_transactions.create(
        {
          transaction_id: crypto.randomUUID(),
          company_id: approverWallet.company_id,
          wallet_id: approverWallet.wallet_id,
          transaction_type: "DEBIT",
          amount: amt,
          description: `Approved wallet point transfer (${transId})`,
          transaction_time: now,
          post_by: actor.userId,
          transaction_status: "APPROVED",
          entry_status: "APPROVED",
        },
        { transaction }
      );
    }
  });

  return { status: 200, message: `Wallet point request ${action.toLowerCase()}` };
};
