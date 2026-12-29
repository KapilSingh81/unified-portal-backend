import crypto from "crypto";
import { Op, QueryTypes } from "sequelize";
import { sequelize } from "../../config/db.config.js";
import {
  userModel,
  master_plan_category,
  maste_plan_sub_category,
  customer_plan_master,
  store_device_subcategory,
  Backend_Master,
  master_sim_profile,
  sim_integrator_master,
  portal_device_master,
  sim_master,
  sim_profile_config,
  taisys_default_ip_mobile,
  sim_activation_master,
  esim_customer_request_upload,
  user_wallets,
  user_wallet_transactions,
  master_device_make,
  master_device_make_model,
  customer_service_mapping,
} from "../../models/index.js";
import {
  getSimStatusFromTaisys,
  getBulkSimDetailsFromTaisys,
  generateActivationRequestBS,
  generateActivationRequestOP,
  generateActivationRequestSimplePreprod,
  generateActivationRequestCommon,
  updateSimDetailsByIccid,
  validateTaisysActivationRequest,
} from "../../utils/taisysClient.js";
import { parseFlexibleDate } from "../../utils/portalHelpers.js";

const round2 = (n) => Math.round((Number(n) + Number.EPSILON) * 100) / 100;

export const getSimPlanCategoryList = async (actor) => {
  const user = await userModel.findOne({ where: { id: actor.userId, is_deleted: false }, raw: true });
  if (!user) return { status: 404, message: "User not found" };
  const data = await master_plan_category.findAll({
    where: { is_active: true, is_deleted: false },
    order: [["category_name", "ASC"]],
    raw: true,
  });
  return { status: 200, message: "SIM plan categories fetched", data };
};

export const getSimPlanSubCategoryList = async (actor, categoryId) => {
  const user = await userModel.findOne({ where: { id: actor.userId, is_deleted: false }, raw: true });
  if (!user) return { status: 404, message: "User not found" };
  const data = await maste_plan_sub_category.findAll({
    where: { fk_category_id: Number(categoryId), is_active: true, is_deleted: false },
    raw: true,
  });
  return { status: 200, message: "SIM plan subcategories fetched", data };
};

export const getUserPlanRateList = async ({
  category_id,
  sub_category_id,
  device_type_id,
  sim_type_id,
  backend_id,
  sim_profile_id,
  owner_id,
}, actor) => {
  const targetUserId = owner_id || actor.userId;
  const [user, cat, subCat, devSub, integrator, backend, simProfile] = await Promise.all([
    userModel.findOne({ where: { id: targetUserId, is_deleted: false }, raw: true }),
    master_plan_category.findByPk(Number(category_id), { raw: true }),
    maste_plan_sub_category.findByPk(Number(sub_category_id), { raw: true }),
    store_device_subcategory.findByPk(Number(device_type_id), { raw: true }),
    sim_integrator_master.findByPk(Number(sim_type_id), { raw: true }),
    Backend_Master.findByPk(Number(backend_id), { raw: true }),
    master_sim_profile.findByPk(Number(sim_profile_id), { raw: true }),
  ]);

  if (!user || !cat || !subCat || !devSub || !integrator || !backend || !simProfile) {
    return { status: 404, message: "Required master or user record not found" };
  }

  const plans = await customer_plan_master.findAll({
    where: {
      company_id: user.company_id,
      user_id: user.id,
      is_active: true,
      is_deleted: false,
      fk_category_id: Number(category_id),
      fk_sub_category_id: Number(sub_category_id),
      fk_device_subcategory_id: Number(device_type_id),
      fk_integrator_code: Number(sim_type_id),
      fk_backend_id: Number(backend_id),
      fk_sim_profile_id: Number(sim_profile_id),
    },
    raw: true,
  });

  const data = plans.map((x) => {
    const rate = Number(x.plan_rate || 0);
    const cgstAmt = (rate * 9) / 100;
    const sgstAmt = (rate * 9) / 100;
    const totalTax = (rate * 18) / 100;
    return {
      ...x,
      amount: rate,
      cgst: 9,
      sgst: 9,
      cgst_amt: cgstAmt,
      sgst_amt: sgstAmt,
      total_tax: totalTax,
      net_amount: rate + totalTax,
      validity: subCat.validityInDays,
      days: subCat.validityInDays,
    };
  });
  return { status: 200, message: "User plan rate fetched", data };
};

export const generateSimRequest = async (add, actor) => {
  const userId = add.fk_user_id || actor.userId;
  const action = String(add.action || "").trim().toUpperCase();
  const iccid = String(add.Iccid || "").trim();
  if (!action || !iccid) return { status: 400, message: "action and Iccid are required" };

  const [user, simData, wallet] = await Promise.all([
    userModel.findOne({ where: { id: userId, is_deleted: false }, raw: true }),
    sim_master.findOne({ where: { iccid } }),
    user_wallets.findOne({ where: { user_id: userId, company_id: actor.companyId, wallet_status: "active" } }),
  ]);
  if (!user) return { status: 404, message: "User not found" };
  if (!simData) return { status: 404, message: "SIM not found" };
  if (!wallet) return { status: 400, message: "Active wallet not found for user" };

  const amount = Number(add.request_amount || 0);
  const cgstAmt = round2((amount * 9) / 100);
  const sgstAmt = round2((amount * 9) / 100);
  const totalTax = round2(cgstAmt + sgstAmt);
  const netAmount = round2(amount + totalTax);

  if (Number(wallet.wallet_balance) < netAmount) {
    return { status: 400, message: "Insufficient wallet balance" };
  }

  let whitelistData = null;
  let simPlan = add.PlanName || "250MB_100SMS";
  let simProfileName = add.Profile || "A+B";
  if (action === "OP" || !["BS", "OPTP", "RN", "RAC"].includes(action)) {
    whitelistData = await taisys_default_ip_mobile.findOne({ where: { fk_user_id: userId }, raw: true });
    if (!whitelistData) return { status: 400, message: "Whitelist IP/mobile profile not configured" };
    if (simData.first_tsp && simData.second_tsp) {
      const sp = await sim_profile_config.findOne({
        where: { first_tsp: simData.first_tsp, second_tsp: simData.second_tsp },
        raw: true,
      });
      if (sp) {
        simPlan = sp.sim_plan || simPlan;
        simProfileName = sp.sim_profile || simProfileName;
      }
    }
  }

  let apiRes;
  if (action === "BS") apiRes = await generateActivationRequestBS(iccid);
  else if (action === "OP") {
    apiRes = await generateActivationRequestOP({
      Iccid: iccid,
      DeviceImei: add.device_IMEI,
      DeviceEsn: add.device_ESN,
      DeviceMake: add.Device_make,
      DeviceModel: add.Device_model,
      PlanName: simPlan,
      Validity: add.months,
      CustodianName: add.custodianName,
      CustodianMobNumber: add.custodianMobNumber,
      Address: add.Address,
      City: add.City,
      Pincode: add.PinCode || add.City,
      IP1: whitelistData?.IP1,
      IP2: whitelistData?.IP2,
      IP3: whitelistData?.IP3,
      IP4: whitelistData?.IP4,
      Mob_1: whitelistData?.Mob_1,
      Mob_2: whitelistData?.Mob_2,
      Profile: simProfileName,
    });
  } else if (["OPTP", "RN", "RAC"].includes(action)) {
    apiRes = await generateActivationRequestSimplePreprod(action, iccid, String(add.months || "1"));
  } else {
    apiRes = await generateActivationRequestCommon({
      action,
      iccid,
      planName: simPlan,
      validity: String(add.months || "1"),
      IP1: whitelistData?.IP1,
      IP2: whitelistData?.IP2,
      IP3: whitelistData?.IP3,
      IP4: whitelistData?.IP4,
      Mob_1: whitelistData?.Mob_1,
      Mob_2: whitelistData?.Mob_2,
      profile: simProfileName,
    });
  }

  const statusCodeStr = apiRes.status || apiRes.Status;
  const resultArr = apiRes.resultObj || apiRes.ResultObj || [];
  if (statusCodeStr !== "SUCX001" || !resultArr.length) {
    return { status: 400, message: apiRes.message || apiRes.Message || "Taisys request failed", data: apiRes };
  }

  const taisysReqId = String(resultArr[0]);
  const statusRes = await getSimStatusFromTaisys(taisysReqId);
  const statusObj = (statusRes.resultObj || statusRes.ResultObj || [])[0] || {};
  const internalReqId = crypto.randomUUID();
  const now = new Date();

  await sequelize.transaction(async (transaction) => {
    await sim_activation_master.create(
      {
        request_id: internalReqId,
        company_id: user.company_id,
        fk_user_id: userId,
        request_date: now,
        plan_cat_id: add.plan_cat_id || null,
        plan_sub_cat_id: add.plan_sub_cat_id || null,
        days: add.months || null,
        months: add.months || null,
        request_status: true,
        no_of_sim: 1,
        request_rate: add.request_rate || amount,
        request_amount: amount,
        cgst: 9,
        sgst: 9,
        igst: 0,
        cgst_amt: cgstAmt,
        sgst_amt: sgstAmt,
        igst_amt: 0,
        total_tax: totalTax,
        net_amount: netAmount,
        taisys_status_c: statusCodeStr,
        taisys_message_c: apiRes.message || apiRes.Message || null,
        taisys_resultObj_c: taisysReqId,
        taisys_status_r: statusRes.status || statusRes.Status || null,
        taisys_message_r: statusRes.message || statusRes.Message || null,
        taisys_resultObj_r_reason: statusObj.reason || statusObj.Reason || null,
        taisys_resultObj_r_status: statusObj.status || statusObj.Status || null,
        taisys_resultObj_r_requestId: statusObj.requestId || statusObj.RequestId || taisysReqId,
        taisys_resultObj_r_company_name: statusObj.companyName || statusObj.CompanyName || null,
        taisys_resultObj_r_type: statusObj.type || statusObj.Type || null,
        int_request_status: statusObj.status || statusObj.Status || "PENDING",
      },
      { transaction }
    );

    await esim_customer_request_upload.create(
      {
        company_id: user.company_id,
        action,
        Iccid: iccid,
        deviceImei: add.device_IMEI || "",
        PlanName: simPlan,
        Validity: String(add.months || ""),
        Profile: simProfileName,
        request_id: internalReqId,
        plan_cat_id: add.plan_cat_id,
        plan_sub_cat_id: add.plan_sub_cat_id,
        request_rate: add.request_rate || amount,
        request_amount: amount,
        net_amount: netAmount,
        created_at: now,
        created_by: actor.userId,
        fk_customer_id: userId,
        int_request_status: statusObj.status || statusObj.Status || "PENDING",
      },
      { transaction }
    );

    await wallet.update(
      { wallet_balance: sequelize.literal(`wallet_balance - ${netAmount}`), updated_at: now },
      { transaction }
    );

    await user_wallet_transactions.create(
      {
        transaction_id: crypto.randomUUID(),
        company_id: user.company_id,
        wallet_id: wallet.wallet_id,
        transaction_type: "DEBIT",
        amount: netAmount,
        description: `To use ${action} request for ICCID ${iccid}`,
        transaction_time: now,
        post_by: userId,
        posted_by: actor.userId,
        posted_date: now,
        transaction_status: "PENDING",
        activation_request_id: internalReqId,
      },
      { transaction }
    );

    await simData.update(
      {
        ticket_id: taisysReqId,
        ticket_status: statusObj.status || statusObj.Status || "PENDING",
        ticket_action: action,
        ticket_validity: add.months || null,
        fk_request_no: internalReqId,
        last_updated_date: now,
      },
      { transaction }
    );
  });

  return {
    status: 200,
    message: "SIM activation request submitted",
    data: {
      internal_request_id: internalReqId,
      taisys_request_id: taisysReqId,
      current_status: statusObj.status || statusObj.Status || "PENDING",
    },
  };
};

export const generateSimRequestLocal = async (add, actor) => {
  const effectiveUserId = add.fk_user_id || actor.userId;
  const postedBy = add.fk_posted_Id || actor.userId;
  const iccid = String(add.Iccid || "").trim();
  const action = String(add.action || "").trim().toUpperCase();

  if (!actor.isAdmin) {
    const hasAccess = await customer_service_mapping.count({
      where: {
        company_id: actor.companyId,
        user_id: effectiveUserId,
        fk_service_id: Number(add.plan_cat_id || 0),
        fk_sim_profile_id: Number(add.fk_sim_profile_id || 0),
        is_deleted: false,
      },
    });
    if (!hasAccess) return { status: 403, message: "User does not have access to this service/SIM profile" };
  }

  const device = await portal_device_master.findOne({
    where: { iccid, ...(actor.isSuperAdmin ? {} : { company_id: actor.companyId }) },
    raw: true,
  });
  if (!device) return { status: 404, message: "Device not found for ICCID" };

  try {
    await updateSimDetailsByIccid(iccid);
  } catch {
    // non-fatal refresh
  }

  const ownerId = device.user_id;
  const plan = await customer_plan_master.findOne({
    where: {
      company_id: device.company_id,
      user_id: ownerId,
      is_active: true,
      is_deleted: false,
      fk_category_id: Number(add.plan_cat_id),
      fk_sub_category_id: Number(add.plan_sub_cat_id),
      fk_device_category_id: Number(add.fk_device_category_id || 0),
      fk_integrator_code: Number(add.fk_integrator_code || 0),
      fk_backend_id: Number(add.fk_backend_id || 0),
      fk_sim_profile_id: Number(add.fk_sim_profile_id || 0),
    },
    raw: true,
  });
  if (!plan || !(Number(plan.plan_rate) > 0)) {
    return { status: 400, message: "User plan rate not configured for this combination" };
  }

  const whitelist = await taisys_default_ip_mobile.findOne({ where: { fk_user_id: ownerId }, raw: true });
  if (!whitelist) return { status: 400, message: "Whitelist profile not found for device owner" };

  const simData = await sim_master.findOne({ where: { iccid } });
  if (!simData) return { status: 404, message: "SIM not found" };

  const blockedStatuses = ["PENDING", "PARTIALLY COMPLETED", "IN_PROGRESS", "HOLD"];
  if (blockedStatuses.includes(String(simData.ticket_status || "").trim().toUpperCase())) {
    return { status: 400, message: "An active request is already pending for this ICCID" };
  }

  const validation = await validateTaisysActivationRequest(iccid, action);
  if (!validation.ok) return { status: validation.status, message: validation.message };

  const simProfile =
    simData.first_tsp && simData.second_tsp
      ? await sim_profile_config.findOne({
          where: { first_tsp: simData.first_tsp, second_tsp: simData.second_tsp },
          raw: true,
        })
      : null;
  if (!simProfile || !simProfile.sim_profile || !simProfile.sim_plan) {
    return { status: 400, message: "Matching sim_profile_config not configured" };
  }

  const [makeRow, modelRow, wallet] = await Promise.all([
    device.fk_device_make_id ? master_device_make.findByPk(device.fk_device_make_id, { raw: true }) : null,
    device.fk_device_model_id ? master_device_make_model.findByPk(device.fk_device_model_id, { raw: true }) : null,
    user_wallets.findOne({ where: { user_id: effectiveUserId, company_id: device.company_id, wallet_status: "active" } }),
  ]);

  if (!wallet) return { status: 400, message: "Active wallet not found" };

  const rate = Number(plan.plan_rate);
  const amount = action === "OPTP" ? rate * Number(add.months || 1) : rate;
  const cgstAmt = round2((amount * 9) / 100);
  const sgstAmt = round2((amount * 9) / 100);
  const totalTax = round2(cgstAmt + sgstAmt);
  const netAmount = round2(amount + totalTax);

  if (Number(wallet.wallet_balance) < netAmount) {
    return { status: 400, message: "Insufficient wallet balance" };
  }

  const now = new Date();
  const stamp = `${String(now.getDate()).padStart(2, "0")}${String(now.getMonth() + 1).padStart(2, "0")}${String(now.getFullYear()).slice(-2)}${String(now.getHours()).padStart(2, "0")}${String(now.getMinutes()).padStart(2, "0")}${String(now.getSeconds()).padStart(2, "0")}${String(now.getMilliseconds()).padStart(3, "0")}`;
  const requestNo = `${action}${stamp}`;
  const internalRequestId = crypto.randomUUID();

  await sequelize.transaction(async (transaction) => {
    await sim_activation_master.create(
      {
        request_id: internalRequestId,
        company_id: device.company_id,
        fk_user_id: effectiveUserId,
        request_date: now,
        plan_cat_id: add.plan_cat_id,
        plan_sub_cat_id: add.plan_sub_cat_id,
        days: add.months,
        months: add.months,
        request_status: true,
        no_of_sim: 1,
        request_rate: rate,
        request_amount: amount,
        cgst: 9,
        sgst: 9,
        igst: 0,
        cgst_amt: cgstAmt,
        sgst_amt: sgstAmt,
        igst_amt: 0,
        total_tax: totalTax,
        net_amount: netAmount,
        int_request_status: "PENDING",
        request_no: requestNo,
        fk_device_category_id: add.fk_device_category_id,
        fk_device_subcategory_id: add.fk_device_subcategory_id,
        fk_integrator_code: add.fk_integrator_code,
        fk_backend_id: add.fk_backend_id,
        fk_sim_profile_id: add.fk_sim_profile_id,
      },
      { transaction }
    );

    await esim_customer_request_upload.create(
      {
        company_id: device.company_id,
        action,
        Iccid: iccid,
        deviceImei: device.imei,
        deviceMake: makeRow?.device_make_name || add.Device_make || "",
        deviceModel: modelRow?.device_model_name || add.Device_model || "",
        Single_Dual_status: "D",
        PlanName: simProfile.sim_plan,
        Validity: String(add.months || ""),
        Project: "AIS140",
        RTO_State: "UP",
        Device_type: "VTS",
        IP1: whitelist.IP1,
        IP2: whitelist.IP2,
        IP3: whitelist.IP3,
        IP4: whitelist.IP4,
        Mob_1: whitelist.Mob_1,
        Mob_2: whitelist.Mob_2,
        Mob_3: whitelist.Mob_3,
        Mob_4: whitelist.Mob_4,
        Profile: simProfile.sim_profile,
        created_at: now,
        request_id: internalRequestId,
        plan_cat_id: add.plan_cat_id,
        plan_sub_cat_id: add.plan_sub_cat_id,
        days: Number(add.months || 0),
        request_status: true,
        no_of_sim: 1,
        request_rate: rate,
        request_amount: amount,
        cgst: 9,
        sgst: 9,
        igst: 0,
        cgst_amt: cgstAmt,
        sgst_amt: sgstAmt,
        igst_amt: 0,
        total_tax: totalTax,
        net_amount: netAmount,
        months: String(add.months || ""),
        is_lock: false,
        created_by: postedBy,
        created_date: now,
        deleted: false,
        fk_customer_id: ownerId,
        int_request_status: "PENDING",
        fk_device_category_id: add.fk_device_category_id,
        fk_device_subcategory_id: add.fk_device_subcategory_id,
        fk_integrator_code: add.fk_integrator_code,
        fk_backend_id: add.fk_backend_id,
        fk_sim_profile_id: add.fk_sim_profile_id,
      },
      { transaction }
    );

    await wallet.update(
      { wallet_balance: sequelize.literal(`wallet_balance - ${netAmount}`), updated_at: now },
      { transaction }
    );

    await user_wallet_transactions.create(
      {
        transaction_id: crypto.randomUUID(),
        company_id: device.company_id,
        wallet_id: wallet.wallet_id,
        transaction_type: "DEBIT",
        amount: netAmount,
        description: `To use ${action} request for ICCID ${iccid}`,
        transaction_time: now,
        post_by: effectiveUserId,
        posted_by: postedBy,
        posted_date: now,
        transaction_status: "PENDING",
        activation_request_id: internalRequestId,
      },
      { transaction }
    );

    await simData.update(
      {
        ticket_action: action,
        ticket_validity: add.months || null,
        ticket_status: "PENDING",
        ticket_id: requestNo,
        fk_request_no: internalRequestId,
        last_updated_date: now,
      },
      { transaction }
    );
  });

  return { status: 201, message: "Local SIM request queued", data: { internal_request_id: internalRequestId, request_no: requestNo } };
};

export const rejectTaisysSimRequest = async (actor, requestId) => {
  const reqData = await sim_activation_master.findOne({
    where: { request_no: requestId, ...(actor.isSuperAdmin ? {} : { company_id: actor.companyId }) },
  });
  if (!reqData) return { status: 404, message: "Request not found" };
  if (reqData.int_request_status !== "PENDING") {
    return { status: 400, message: "Only PENDING requests can be rejected" };
  }

  const now = new Date();
  await sequelize.transaction(async (transaction) => {
    await sim_activation_master.update(
      { int_request_status: "REJECTED" },
      { where: { request_id: reqData.request_id }, transaction }
    );
    await esim_customer_request_upload.update(
      { int_request_status: "REJECTED", updated_by: actor.userId, updated_date: now },
      { where: { request_id: reqData.request_id }, transaction }
    );
    await sim_master.update(
      { ticket_id: "", ticket_action: "", ticket_status: "REJECTED", ticket_validity: 0, last_updated_date: now },
      { where: { ticket_id: requestId }, transaction }
    );

    const walletTxn = await user_wallet_transactions.findOne({
      where: { activation_request_id: reqData.request_id },
      transaction,
    });
    if (walletTxn) {
      await walletTxn.update({ transaction_status: "REJECTED", action_by: actor.userId, action_date: now }, { transaction });
      const wallet = await user_wallets.findByPk(walletTxn.wallet_id, { transaction });
      if (wallet) {
        await wallet.update(
          { wallet_balance: sequelize.literal(`wallet_balance + ${Number(walletTxn.amount)}`), updated_at: now },
          { transaction }
        );
      }
      await user_wallet_transactions.create(
        {
          transaction_id: crypto.randomUUID(),
          company_id: reqData.company_id,
          wallet_id: walletTxn.wallet_id,
          transaction_type: "CREDIT",
          amount: walletTxn.amount,
          description: `Refund for rejected request: ${requestId}`,
          transaction_time: now,
          post_by: actor.userId,
          transaction_status: "SUCCESS",
          activation_request_id: reqData.request_id,
        },
        { transaction }
      );
    }
  });

  return { status: 200, message: "SIM request rejected and wallet refunded" };
};

export const getTaisysSimStatus = async (requestId) => {
  const statusRes = await getSimStatusFromTaisys(requestId);
  const statusObj = (statusRes.resultObj || statusRes.ResultObj || [])[0] || {};
  const newStatus = statusObj.status || statusObj.Status;
  if (newStatus) {
    await sim_activation_master.update(
      {
        taisys_status_r: statusRes.status || statusRes.Status,
        taisys_message_r: statusRes.message || statusRes.Message,
        taisys_resultObj_r_status: newStatus,
        taisys_resultObj_r_reason: statusObj.reason || statusObj.Reason || null,
        int_request_status: newStatus,
      },
      { where: { taisys_resultObj_c: String(statusObj.requestId || statusObj.RequestId || requestId) } }
    );
    await sim_master.update(
      { ticket_status: newStatus, last_updated_date: new Date() },
      { where: { ticket_id: requestId } }
    );
  }
  return statusRes;
};

export const updateBulkSimDetails = async (iccidList) => {
  const result = await getBulkSimDetailsFromTaisys(iccidList);
  const code = result.apiResponseCode || result.ApiResponseCode;
  const entities = result.ImeiEntity || result.imeiEntity || [];
  if (code === "LCM_001" && entities.length) {
    const now = new Date();
    await sequelize.transaction(async (transaction) => {
      for (const sim of entities) {
        const iccid = sim.iccid || sim.Iccid;
        if (!iccid) continue;
        await sim_master.update(
          {
            first_imsi: sim.imei || sim.Imei || null,
            first_tsp: sim.operator1 || sim.Operator1 || null,
            first_sim: sim.primaryMSISDN || sim.PrimaryMSISDN || null,
            first_status: sim.primaryStatus || sim.PrimaryStatus || null,
            second_tsp: sim.operator2 || sim.Operator2 || null,
            second_sim: sim.fallbackMSISDN || sim.FallbackMSISDN || null,
            second_status: sim.fallbackStatus || sim.FallbackStatus || null,
            card_state: sim.cardState || sim.CardState || null,
            card_status: sim.cardStatus || sim.CardStatus || null,
            activated_date: parseFlexibleDate(sim.activateOn || sim.ActivateOn),
            valid_till_date: parseFlexibleDate(sim.expiredOn || sim.ExpiredOn),
            sim_plan: sim.plan || sim.Plan || null,
            singleDualStatus: sim.singleDualStatus || sim.SingleDualStatus || null,
            fallBackIccid: sim.fallBackIccid || sim.FallBackIccid || null,
            apiResponseCode: code,
            apiResponseMsg: result.apiResponseMsg || result.ApiResponseMsg || null,
            last_updated_date: now,
          },
          { where: { iccid }, transaction }
        );
      }
    });
  }
  return result;
};

export const runTaisysPendingScheduler = async () => {
  const pending = await sim_activation_master.findAll({
    where: { taisys_resultObj_r_status: "PENDING", taisys_resultObj_c: { [Op.ne]: null } },
    limit: 100,
  });
  let updated = 0;
  for (const req of pending) {
    try {
      await getTaisysSimStatus(req.taisys_resultObj_c);
      updated++;
    } catch {
      // continue batch
    }
  }
  return { checked: pending.length, updated };
};

export const runTaisysNewDeviceScheduler = async () => {
  const sims = await sim_master.findAll({
    where: {
      fk_integrator_code: 1,
      [Op.or]: [{ is_updated: false }, { first_tsp: null, apiResponseCode: "LCM_001" }],
    },
    limit: 100,
    raw: true,
  });
  let updated = 0;
  for (const s of sims) {
    try {
      await updateSimDetailsByIccid(s.iccid);
      await sim_master.update({ is_updated: true }, { where: { sim_id: s.sim_id } });
      updated++;
    } catch {
      // continue batch
    }
  }
  return { checked: sims.length, updated };
};

export const getRequestNotificationTab = async (actor) =>
  sequelize.query(
    `SELECT ISNULL(int_request_status, 'UNKNOWN') AS status, COUNT(*) AS count
     FROM sim_activation_master
     WHERE fk_user_id = :userId AND company_id = :companyId AND CAST(request_date AS DATE) = CAST(GETDATE() AS DATE)
     GROUP BY ISNULL(int_request_status, 'UNKNOWN')`,
    { replacements: { userId: actor.userId, companyId: actor.companyId }, type: QueryTypes.SELECT }
  );
