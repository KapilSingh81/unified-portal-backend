import { QueryTypes } from "sequelize";
import { sequelize } from "../../config/db.config.js";
import { user_wallet_transactions } from "../../models/index.js";

/** Stops the running transaction and becomes the API answer. */
export class AccountError extends Error {
  constructor(status, message) {
    super(message);
    this.status = status;
  }
}

/** Money is counted in whole paise, so adding and splitting never drifts. */
export const toPaise = (value) => Math.round(Number(value) * 100);
export const fromPaise = (paise) => (paise / 100).toFixed(2);

/**
 * Adds points to a wallet (paise > 0) or takes them out (paise < 0) and writes the passbook row.
 * The balance is changed by one UPDATE that also checks it, so two requests at once cannot overspend.
 */
export const movePoints = async ({ user, paise, description, by, receiverId = null, transaction }) => {
  const now = new Date();
  const replacements = { userId: user.id, companyId: user.company_id, delta: fromPaise(paise), now };
  await sequelize.query(
    `INSERT INTO user_wallets (wallet_id, company_id, user_id, wallet_balance, wallet_currency, wallet_status, created_at, updated_at)
     SELECT LOWER(CONVERT(char(36), NEWID())), :companyId, :userId, 0, 'INR', 'Active', :now, :now
     WHERE NOT EXISTS (SELECT 1 FROM user_wallets WITH (UPDLOCK, HOLDLOCK) WHERE user_id = :userId AND company_id = :companyId)`,
    { replacements, transaction }
  );
  await sequelize.query(
    `UPDATE user_wallets SET wallet_balance = wallet_balance + CAST(:delta AS decimal(18,2)), updated_at = :now
     WHERE user_id = :userId AND company_id = :companyId AND wallet_status = 'Active'
       AND wallet_balance + CAST(:delta AS decimal(18,2)) >= 0;
     IF @@ROWCOUNT <> 1 THROW 50010, 'WALLET_NOT_CHANGED', 1;`,
    { replacements, transaction }
  ).catch((error) => {
    if (!String(error.message).includes("WALLET_NOT_CHANGED")) throw error;
    throw new AccountError(400, paise < 0 ? "You do not have enough points" : "This wallet is not active");
  });
  const [wallet] = await sequelize.query(
    "SELECT wallet_id, wallet_balance FROM user_wallets WHERE user_id = :userId AND company_id = :companyId",
    { replacements, transaction, type: QueryTypes.SELECT }
  );
  await user_wallet_transactions.create({
    company_id: user.company_id,
    wallet_id: wallet.wallet_id,
    transaction_type: paise < 0 ? "DEBIT" : "CREDIT",
    amount: fromPaise(Math.abs(paise)),
    description,
    transaction_time: now,
    post_by: by,
    posted_by: by,
    posted_date: now,
    transaction_status: "SUCCESS",
    receiver_user_id: receiverId,
  }, { transaction });
  return Number(wallet.wallet_balance);
};

export const getBalance = async (user) => {
  const [row] = await sequelize.query(
    "SELECT wallet_balance FROM user_wallets WHERE user_id = :userId AND company_id = :companyId",
    { replacements: { userId: user.id, companyId: user.company_id }, type: QueryTypes.SELECT }
  );
  return Number(row?.wallet_balance ?? 0);
};
