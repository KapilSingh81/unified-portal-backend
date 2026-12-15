import { DataTypes } from "sequelize";
import { sequelize } from "../../config/db.config.js";

const opts = (tableName) => ({ tableName, freezeTableName: true, timestamps: false });

export const sim_status_sensorise = sequelize.define(
  "sim_status_sensorise",
  {
    Sr_No: { type: DataTypes.BIGINT, primaryKey: true, autoIncrement: true },
    SIM_No: { type: DataTypes.STRING(100), allowNull: false },
    Card_State: { type: DataTypes.STRING(100), allowNull: false, defaultValue: "" },
    Card_Status: { type: DataTypes.STRING(100), allowNull: false, defaultValue: "" },
    Customer_Name: { type: DataTypes.STRING(255), allowNull: false, defaultValue: "" },
    Account_No: { type: DataTypes.STRING(100), allowNull: false, defaultValue: "" },
    Order_No: { type: DataTypes.STRING(100), allowNull: false, defaultValue: "" },
    Product: { type: DataTypes.STRING(255), allowNull: false, defaultValue: "" },
    Project: { type: DataTypes.STRING(255), allowNull: false, defaultValue: "" },
    SMS_Usage: { type: DataTypes.STRING(100), allowNull: false, defaultValue: "" },
    Data_usage: { type: DataTypes.STRING(100), allowNull: false, defaultValue: "" },
    IMEI: { type: DataTypes.STRING(100), allowNull: false, defaultValue: "" },
    Bootstrap_Primary_IMSI: { type: DataTypes.STRING(100), allowNull: false, defaultValue: "" },
    Bootstrap_Primary_TSP: { type: DataTypes.STRING(100), allowNull: false, defaultValue: "" },
    Bootstrap_Primary_MSISDN: { type: DataTypes.STRING(100), allowNull: false, defaultValue: "" },
    Bootstrap_Primary_Subscription_Status: { type: DataTypes.STRING(100), allowNull: false, defaultValue: "" },
    Bootstrap_Primary_Activation_Date: { type: DataTypes.STRING(100), allowNull: false, defaultValue: "" },
    Bootstrap_FallBack_IMSI: { type: DataTypes.STRING(100), allowNull: false, defaultValue: "" },
    Bootstrap_FallBack_TSP: { type: DataTypes.STRING(100), allowNull: false, defaultValue: "" },
    Bootstrap_FallBack_MSISDN: { type: DataTypes.STRING(100), allowNull: false, defaultValue: "" },
    Bootstrap_FallBack_Subscription_Status: { type: DataTypes.STRING(100), allowNull: false, defaultValue: "" },
    Bootstrap_FallBack_Activation_Date: { type: DataTypes.STRING(100), allowNull: false, defaultValue: "" },
    Date_of_Changeover_to_Commercial_Plan: { type: DataTypes.STRING(100), allowNull: false, defaultValue: "" },
    Card_End_Date: { type: DataTypes.STRING(100), allowNull: false, defaultValue: "" },
    Commercial_Primary_IMSI: { type: DataTypes.STRING(100), allowNull: false, defaultValue: "" },
    Commercial_Primary_TSP: { type: DataTypes.STRING(100), allowNull: false, defaultValue: "" },
    Commercial_Primary_MSISDN: { type: DataTypes.STRING(100), allowNull: false, defaultValue: "" },
    Commercial_Primary_Subscription_Status: { type: DataTypes.STRING(100), allowNull: false, defaultValue: "" },
    Commercial_Fallback_IMSI: { type: DataTypes.STRING(100), allowNull: false, defaultValue: "" },
    Commercial_Fallback_TSP: { type: DataTypes.STRING(100), allowNull: false, defaultValue: "" },
    Commercial_Fallback_MSISDN: { type: DataTypes.STRING(100), allowNull: false, defaultValue: "" },
    Commercial_Fallback_Subscription_Status: { type: DataTypes.STRING(100), allowNull: false, defaultValue: "" },
    Commercial_Alternate_IMSI: { type: DataTypes.STRING(100), allowNull: false, defaultValue: "" },
    Commercial_Alternate_TSP: { type: DataTypes.STRING(100), allowNull: false, defaultValue: "" },
    Commercial_Alternate_MSISDN: { type: DataTypes.STRING(100), allowNull: false, defaultValue: "" },
    Commercial_Alternate_Subscription_Status: { type: DataTypes.STRING(100), allowNull: false, defaultValue: "" },
    Last_SR_Number: { type: DataTypes.STRING(100), allowNull: false, defaultValue: "" },
    Last_SR_Action: { type: DataTypes.STRING(100), allowNull: false, defaultValue: "" },
    Last_SR_Product: { type: DataTypes.STRING(255), allowNull: false, defaultValue: "" },
    Last_SR_date: { type: DataTypes.STRING(100), allowNull: false, defaultValue: "" },
    Last_SR_Raised_By: { type: DataTypes.STRING(100), allowNull: false, defaultValue: "" },
    F42: { type: DataTypes.STRING(255), allowNull: false, defaultValue: "" },
    company_id: { type: DataTypes.UUID, allowNull: true },
    user_id: { type: DataTypes.UUID, allowNull: true },
  },
  opts("sim_status_sensorise")
);

export const senso_access_key_token_master = sequelize.define(
  "senso_access_key_token_master",
  {
    pk_sens_code: { type: DataTypes.INTEGER, primaryKey: true, autoIncrement: true },
    company_id: { type: DataTypes.UUID, allowNull: false },
    fk_user_id: { type: DataTypes.UUID, allowNull: false },
    relationId: { type: DataTypes.STRING(255), allowNull: false },
    shared_key: { type: DataTypes.STRING(500), allowNull: false },
    access_key: { type: DataTypes.STRING(500), allowNull: false },
    access_token: { type: DataTypes.STRING(4000), allowNull: false },
    environment: { type: DataTypes.STRING(50), allowNull: false },
    generation_date: { type: DataTypes.DATE, allowNull: false },
  },
  opts("senso_access_key_token_master")
);

export const senso_access_key_token_master_log = sequelize.define(
  "senso_access_key_token_master_log",
  {
    pk_sens_code: { type: DataTypes.INTEGER, primaryKey: true, autoIncrement: true },
    company_id: { type: DataTypes.UUID, allowNull: false },
    fk_user_id: { type: DataTypes.UUID, allowNull: false },
    relationId: { type: DataTypes.STRING(255), allowNull: false },
    shared_key: { type: DataTypes.STRING(500), allowNull: false },
    access_key: { type: DataTypes.STRING(500), allowNull: false },
    access_token: { type: DataTypes.STRING(4000), allowNull: false },
    environment: { type: DataTypes.STRING(50), allowNull: false },
    generation_date: { type: DataTypes.DATE, allowNull: false },
  },
  opts("senso_access_key_token_master_log")
);

export const senso_request_parent = sequelize.define(
  "senso_request_parent",
  {
    pk_parent_request_id: { type: DataTypes.BIGINT, primaryKey: true, autoIncrement: true },
    company_id: { type: DataTypes.UUID, allowNull: false },
    customerId: { type: DataTypes.STRING(100), allowNull: false },
    posted_date: { type: DataTypes.DATE, allowNull: false },
    posted_by: { type: DataTypes.UUID, allowNull: false },
    apiResponseCode: { type: DataTypes.STRING(100), allowNull: true },
    apiResponseMsg: { type: DataTypes.STRING(500), allowNull: true },
    srId: { type: DataTypes.STRING(100), allowNull: true },
    reference: { type: DataTypes.STRING(255), allowNull: true },
    requestedDate: { type: DataTypes.DATE, allowNull: true },
    cardCount: { type: DataTypes.INTEGER, allowNull: true },
    srStatus: { type: DataTypes.STRING(100), allowNull: true },
    failReason: { type: DataTypes.STRING(500), allowNull: true },
    actionRequested: { type: DataTypes.STRING(100), allowNull: true },
    closureDate: { type: DataTypes.DATE, allowNull: true },
  },
  opts("senso_request_parent")
);

export const senso_request_child_ccoEntity = sequelize.define(
  "senso_request_child_ccoEntity",
  {
    pk_request_cooEntity_id: { type: DataTypes.BIGINT, primaryKey: true, autoIncrement: true },
    customerId: { type: DataTypes.STRING(100), allowNull: false },
    utrNo: { type: DataTypes.STRING(100), allowNull: true },
    invoiceNo: { type: DataTypes.STRING(100), allowNull: true },
    iccid: { type: DataTypes.STRING(100), allowNull: true },
    projectName: { type: DataTypes.STRING(255), allowNull: true },
    productName: { type: DataTypes.STRING(255), allowNull: true },
    requestDate: { type: DataTypes.STRING(100), allowNull: true },
    price: { type: DataTypes.STRING(100), allowNull: true },
    fk_parent_id: { type: DataTypes.BIGINT, allowNull: false },
  },
  opts("senso_request_child_ccoEntity")
);

export const senso_request_child_mkycEntity = sequelize.define(
  "senso_request_child_mkycEntity",
  {
    pk_request_mkycEntity_id: { type: DataTypes.BIGINT, primaryKey: true, autoIncrement: true },
    mkyc_iccid: { type: DataTypes.STRING(100), allowNull: false },
    imei: { type: DataTypes.STRING(100), allowNull: false },
    deviceSerialNo: { type: DataTypes.STRING(100), allowNull: false },
    deviceModel: { type: DataTypes.STRING(100), allowNull: true },
    deviceMake: { type: DataTypes.STRING(100), allowNull: true },
    engineNo: { type: DataTypes.STRING(100), allowNull: true },
    chassisNo: { type: DataTypes.STRING(100), allowNull: true },
    vehicleRegNo: { type: DataTypes.STRING(100), allowNull: true },
    ownerName: { type: DataTypes.STRING(255), allowNull: true },
    ownerMobile: { type: DataTypes.STRING(50), allowNull: true },
    ownerAddress: { type: DataTypes.STRING(500), allowNull: true },
    proofOfIdentityTypeStr: { type: DataTypes.STRING(100), allowNull: true },
    poiDocNo: { type: DataTypes.STRING(100), allowNull: true },
    proofOfAddressTypeStr: { type: DataTypes.STRING(100), allowNull: true },
    poaDocNo: { type: DataTypes.STRING(100), allowNull: true },
    posted_date: { type: DataTypes.DATE, allowNull: false },
    posted_by: { type: DataTypes.UUID, allowNull: false },
    sim_status: { type: DataTypes.STRING(100), allowNull: true },
    fk_parent_id: { type: DataTypes.BIGINT, allowNull: false },
  },
  opts("senso_request_child_mkycEntity")
);
