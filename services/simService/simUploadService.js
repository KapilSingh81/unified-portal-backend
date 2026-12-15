import { sequelize } from "../../config/db.config.js";
import { sim_status_sensorise } from "../../models/index.js";
import { parseExcelRows } from "../../utils/portalHelpers.js";

export const uploadSimDataExcel = async (fileBuffer, actor, targetUserId = null) => {
  const rows = parseExcelRows(fileBuffer);
  const dataRows = rows.slice(1).filter((r) => r.some((c) => String(c).trim() !== ""));
  if (!dataRows.length) return { status: 400, message: "No SIM data rows found in file" };

  const ownerUserId = targetUserId || actor.userId;
  const records = dataRows.map((c) => ({
    SIM_No: String(c[1] ?? "").trim(),
    Card_State: String(c[2] ?? "").trim(),
    Card_Status: String(c[3] ?? "").trim(),
    Customer_Name: String(c[4] ?? "").trim(),
    Account_No: String(c[5] ?? "").trim(),
    Order_No: String(c[6] ?? "").trim(),
    Product: String(c[7] ?? "").trim(),
    Project: String(c[8] ?? "").trim(),
    SMS_Usage: String(c[9] ?? "").trim(),
    Data_usage: String(c[10] ?? "").trim(),
    IMEI: String(c[11] ?? "").trim(),
    Bootstrap_Primary_IMSI: String(c[12] ?? "").trim(),
    Bootstrap_Primary_TSP: String(c[13] ?? "").trim(),
    Bootstrap_Primary_MSISDN: String(c[14] ?? "").trim(),
    Bootstrap_Primary_Subscription_Status: String(c[15] ?? "").trim(),
    Bootstrap_Primary_Activation_Date: String(c[16] ?? "").trim(),
    Bootstrap_FallBack_IMSI: String(c[17] ?? "").trim(),
    Bootstrap_FallBack_TSP: String(c[18] ?? "").trim(),
    Bootstrap_FallBack_MSISDN: String(c[19] ?? "").trim(),
    Bootstrap_FallBack_Subscription_Status: String(c[20] ?? "").trim(),
    Bootstrap_FallBack_Activation_Date: String(c[21] ?? "").trim(),
    Date_of_Changeover_to_Commercial_Plan: String(c[22] ?? "").trim(),
    Card_End_Date: String(c[23] ?? "").trim(),
    Commercial_Primary_IMSI: String(c[24] ?? "").trim(),
    Commercial_Primary_TSP: String(c[25] ?? "").trim(),
    Commercial_Primary_MSISDN: String(c[26] ?? "").trim(),
    Commercial_Primary_Subscription_Status: String(c[27] ?? "").trim(),
    Commercial_Fallback_IMSI: String(c[28] ?? "").trim(),
    Commercial_Fallback_TSP: String(c[29] ?? "").trim(),
    Commercial_Fallback_MSISDN: String(c[30] ?? "").trim(),
    Commercial_Fallback_Subscription_Status: String(c[31] ?? "").trim(),
    Commercial_Alternate_IMSI: String(c[32] ?? "").trim(),
    Commercial_Alternate_TSP: String(c[33] ?? "").trim(),
    Commercial_Alternate_MSISDN: String(c[34] ?? "").trim(),
    Commercial_Alternate_Subscription_Status: String(c[35] ?? "").trim(),
    Last_SR_Number: String(c[36] ?? "").trim(),
    Last_SR_Action: String(c[37] ?? "").trim(),
    Last_SR_Product: String(c[38] ?? "").trim(),
    Last_SR_date: String(c[39] ?? "").trim(),
    Last_SR_Raised_By: String(c[40] ?? "").trim(),
    F42: String(c[41] ?? "").trim(),
    company_id: actor.companyId,
    user_id: ownerUserId,
  }));

  await sequelize.transaction(async (transaction) => {
    await sim_status_sensorise.destroy({
      where: { company_id: actor.companyId, user_id: ownerUserId },
      transaction,
    });
    await sim_status_sensorise.bulkCreate(records, { transaction });
  });

  return { status: 201, message: "Data Saved", data: { count: records.length } };
};
