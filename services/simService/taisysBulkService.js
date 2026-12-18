import { Op, QueryTypes } from "sequelize";
import { sequelize } from "../../config/db.config.js";
import {
  master_plan_category,
  maste_plan_sub_category,
  customer_plan_master,
  store_device_category,
  store_device_subcategory,
  Backend_Master,
  master_sim_profile,
  sim_integrator_master,
  portal_device_master,
  sim_master,
  taisys_default_ip_mobile,
  taisys_bulk_request_master,
  taisys_bulk_request_child,
  user_wallets,
} from "../../models/index.js";
import {
  getSimStatusFromTaisys,
  getSimDetailsFromTaisys,
  updateSimDetailsByIccid,
  validateTaisysActivationRequest,
} from "../../utils/taisysClient.js";
import { generateSimRequestLocal } from "./simRequestService.js";

export const verifyTaisysBulkRequest = async (req, actor) => {
  const createdBy = req.created_by || actor.userId;
  const children = req.child_request || [];
  if (!children.length) return { status: 400, message: "child_request is required" };
  if (!["OP", "RN", "RAC", "OPTP"].includes(req.action_name)) {
    return { status: 400, message: "action_name must be one of OP, RN, RAC, OPTP" };
  }

  const uniqueIccids = [...new Set(children.map((c) => String(c.request_iccid || "").trim()).filter(Boolean))];
  if (!uniqueIccids.length) return { status: 400, message: "No valid ICCIDs provided" };

  const [cat, subCat, devCat, devSub, backend, simProf, integrator] = await Promise.all([
    master_plan_category.findByPk(Number(req.fk_plan_category_id)),
    maste_plan_sub_category.findByPk(Number(req.fk_plan_sub_category_id)),
    store_device_category.findByPk(Number(req.fk_device_category_id)),
    store_device_subcategory.findByPk(Number(req.fk_device_subcategory_id)),
    Backend_Master.findByPk(Number(req.fk_backend_id)),
    master_sim_profile.findByPk(Number(req.fk_sim_profile_id)),
    sim_integrator_master.findByPk(Number(req.fk_sim_type_id)),
  ]);
  if (!cat || !subCat || !devCat || !devSub || !backend || !simProf || !integrator) {
    return { status: 400, message: "One or more master IDs are invalid" };
  }

  const ownerId = req.owner_id || createdBy;
  const customerPlan = await customer_plan_master.findOne({
    where: {
      company_id: actor.companyId,
      user_id: ownerId,
      fk_category_id: Number(req.fk_plan_category_id),
      fk_sub_category_id: Number(req.fk_plan_sub_category_id),
      fk_device_category_id: Number(req.fk_device_category_id),
      fk_device_subcategory_id: Number(req.fk_device_subcategory_id),
      fk_integrator_code: Number(req.fk_sim_type_id),
      fk_backend_id: Number(req.fk_backend_id),
      fk_sim_profile_id: Number(req.fk_sim_profile_id),
      is_deleted: false,
      is_active: true,
    },
    raw: true,
  });
  if (!customerPlan) return { status: 400, message: "User plan not found" };

  const rate =
    req.action_name === "OPTP"
      ? Number(customerPlan.plan_rate) * Number(req.validity || 1)
      : Number(customerPlan.plan_rate);
  const totalAmount = rate * uniqueIccids.length;

  const wallet = await user_wallets.findOne({
    where: { user_id: createdBy, company_id: actor.companyId, wallet_status: "active" },
    raw: true,
  });
  if (!wallet || Number(wallet.wallet_balance) < totalAmount) {
    return {
      status: 400,
      message: "Insufficient wallet balance",
      data: { wallet_balance: wallet?.wallet_balance || 0, required_amount: totalAmount },
    };
  }

  const whitelist = await taisys_default_ip_mobile.findOne({ where: { fk_user_id: ownerId }, raw: true });
  const results = [];
  let invalidCount = 0;

  for (const iccid of uniqueIccids) {
    try {
      await updateSimDetailsByIccid(iccid);
    } catch {
      // ignore refresh error
    }
    const dev = await portal_device_master.findOne({
      where: { iccid, ...(actor.isSuperAdmin ? {} : { company_id: actor.companyId }) },
      raw: true,
    });
    if (!dev) {
      invalidCount++;
      results.push({ iccid, remark: "Invalid ICCID", isValid: false });
      continue;
    }
    if (String(dev.user_id).toLowerCase() !== String(ownerId).toLowerCase()) {
      invalidCount++;
      results.push({ iccid, remark: "Device not assigned to owner user!", isValid: false });
      continue;
    }
    if (!whitelist) {
      invalidCount++;
      results.push({ iccid, remark: "Whitelist profile not found for user!", isValid: false });
      continue;
    }
    const sim = await sim_master.findOne({ where: { iccid }, raw: true });
    if (!sim || !sim.first_tsp || !sim.second_tsp) {
      invalidCount++;
      results.push({ iccid, remark: "SIM profile not found!", isValid: false });
      continue;
    }
    if (
      sim.first_tsp.toLowerCase() !== simProf.first_sim_profile.toLowerCase() ||
      sim.second_tsp.toLowerCase() !== simProf.second_sim_profile.toLowerCase()
    ) {
      invalidCount++;
      results.push({ iccid, remark: "SIM profile not matched!", isValid: false });
      continue;
    }
    const blocked = ["PENDING", "PARTIALLY COMPLETED", "IN_PROGRESS", "HOLD"];
    if (blocked.includes(String(sim.ticket_status || "").trim().toUpperCase())) {
      invalidCount++;
      results.push({ iccid, remark: "Already Requested", isValid: false });
      continue;
    }
    const vRes = await validateTaisysActivationRequest(iccid, req.action_name);
    if (!vRes.ok) {
      invalidCount++;
      results.push({ iccid, remark: vRes.message, isValid: false });
      continue;
    }
    results.push({ iccid, remark: "Valid", isValid: true });
  }

  return {
    status: invalidCount > 0 ? 400 : 200,
    message: invalidCount > 0 ? "Invalid Request" : "Validation passed",
    data: results,
  };
};

export const createTaisysBulkRequest = async (req, actor) => {
  const verified = await verifyTaisysBulkRequest(req, actor);
  if (verified.status !== 200) return verified;

  const postedBy = req.created_by || actor.userId;
  const ownerId = req.owner_id || postedBy;
  const uniqueIccids = verified.data.map((x) => x.iccid);

  const customerPlan = await customer_plan_master.findOne({
    where: {
      company_id: actor.companyId,
      user_id: ownerId,
      fk_category_id: Number(req.fk_plan_category_id),
      fk_sub_category_id: Number(req.fk_plan_sub_category_id),
      fk_device_category_id: Number(req.fk_device_category_id),
      fk_device_subcategory_id: Number(req.fk_device_subcategory_id),
      fk_integrator_code: Number(req.fk_sim_type_id),
      fk_backend_id: Number(req.fk_backend_id),
      fk_sim_profile_id: Number(req.fk_sim_profile_id),
      is_deleted: false,
      is_active: true,
    },
    raw: true,
  });

  const planRate =
    req.action_name === "OPTP"
      ? Number(customerPlan.plan_rate) * Number(req.validity || 1)
      : Number(customerPlan.plan_rate);
  const totalAmount = planRate * uniqueIccids.length;
  const now = new Date();
  const requestNo = `TAISYS${String(now.getDate()).padStart(2, "0")}${String(now.getMonth() + 1).padStart(2, "0")}${now.getFullYear()}${String(now.getHours()).padStart(2, "0")}${String(now.getMinutes()).padStart(2, "0")}${String(now.getSeconds()).padStart(2, "0")}`;

  const master = await sequelize.transaction(async (transaction) => {
    const m = await taisys_bulk_request_master.create(
      {
        company_id: actor.companyId,
        taisys_request_no: requestNo,
        fk_plan_category_id: Number(req.fk_plan_category_id),
        fk_plan_sub_category_id: Number(req.fk_plan_sub_category_id),
        validity: Number(req.validity || 1),
        action_name: req.action_name,
        created_by: postedBy,
        created_date: now,
        updated_by: postedBy,
        updated_date: now,
        deleted: false,
        fk_device_category_id: Number(req.fk_device_category_id),
        fk_device_subcategory_id: Number(req.fk_device_subcategory_id),
        fk_sim_type_id: Number(req.fk_sim_type_id),
        fk_backend_id: Number(req.fk_backend_id),
        plan_rate: planRate,
        total_amount: totalAmount,
        sim_count: uniqueIccids.length,
        fk_sim_profile_id: Number(req.fk_sim_profile_id),
      },
      { transaction }
    );
    await taisys_bulk_request_child.bulkCreate(
      uniqueIccids.map((iccid) => ({ fk_taisys_request_id: m.pk_taisys_request_id, request_iccid: iccid })),
      { transaction }
    );
    return m;
  });

  for (const iccid of uniqueIccids) {
    await generateSimRequestLocal(
      {
        fk_user_id: postedBy,
        fk_posted_Id: postedBy,
        plan_cat_id: req.fk_plan_category_id,
        plan_sub_cat_id: req.fk_plan_sub_category_id,
        months: req.validity,
        request_rate: customerPlan.plan_rate,
        request_amount: customerPlan.plan_rate,
        action: req.action_name,
        Iccid: iccid,
        fk_device_category_id: req.fk_device_category_id,
        fk_device_subcategory_id: req.fk_device_subcategory_id,
        fk_integrator_code: req.fk_sim_type_id,
        fk_backend_id: req.fk_backend_id,
        fk_sim_profile_id: req.fk_sim_profile_id,
      },
      actor
    );
  }

  return {
    status: 201,
    message: "Taisys bulk request created",
    data: {
      pk_taisys_request_id: master.pk_taisys_request_id,
      taisys_request_no: master.taisys_request_no,
      total_iccid: uniqueIccids.length,
      plan_rate: planRate,
      total_amount: totalAmount,
    },
  };
};

export const getTaisysBulkRequestList = async ({ from_date, to_date } = {}, actor) => {
  const filters = ["deleted = 0"];
  const replacements = {};
  // Dates are optional: without them every request is listed.
  if (from_date) {
    filters.push("created_date >= CAST(:fromDate AS DATE)");
    replacements.fromDate = from_date;
  }
  if (to_date) {
    filters.push("created_date < DATEADD(DAY, 1, CAST(:toDate AS DATE))");
    replacements.toDate = to_date;
  }
  if (!actor.isSuperAdmin) {
    filters.push("company_id = :companyId");
    replacements.companyId = actor.companyId;
  }
  if (!actor.isAdmin) {
    filters.push("created_by = :userId");
    replacements.userId = actor.userId;
  }
  const masters = await sequelize.query(
    `SELECT * FROM taisys_bulk_request_master WHERE ${filters.join(" AND ")} ORDER BY pk_taisys_request_id DESC`,
    { replacements, type: QueryTypes.SELECT }
  );
  if (!masters.length) return [];
  const ids = masters.map((m) => m.pk_taisys_request_id);
  const children = await taisys_bulk_request_child.findAll({
    where: { fk_taisys_request_id: { [Op.in]: ids } },
    raw: true,
  });
  const childMap = new Map();
  for (const c of children) {
    const key = String(c.fk_taisys_request_id);
    if (!childMap.has(key)) childMap.set(key, []);
    childMap.get(key).push(c);
  }
  return masters.map((m) => ({ ...m, child_request: childMap.get(String(m.pk_taisys_request_id)) || [] }));
};

export const getTaisysSimDetails = (iccid) => getSimDetailsFromTaisys(iccid);
export const getTaisysRequestStatus = (reqNo) => getSimStatusFromTaisys(reqNo);
