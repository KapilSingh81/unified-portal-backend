import { Op } from "sequelize";
import { sequelize } from "../../config/db.config.js";
import { account_device_plan, master_device_make, master_device_make_model, portal_device_master } from "../../models/index.js";

export const getDeviceMakeModelList = async ({ deviceMakeId, searchText = "", pageNumber = 1, pageSize = 25 } = {}) => {
  const where = { is_deleted: false };
  if (deviceMakeId !== undefined && deviceMakeId !== null && deviceMakeId !== "") {
    where.fk_device_make_id = Number(deviceMakeId);
  }
  if (searchText && String(searchText).trim()) {
    const like = { [Op.like]: `%${String(searchText).trim()}%` };
    where[Op.or] = [{ device_model_name: like }, { "$make.device_make_name$": like }];
  }
  const page = Math.max(1, Number(pageNumber) || 1);
  const limit = Math.max(1, Math.min(200, Number(pageSize) || 25));
  const { count, rows } = await master_device_make_model.findAndCountAll({
    where,
    include: [{ association: "make", attributes: [], required: false }],
    attributes: { include: [[sequelize.col("make.device_make_name"), "device_make_name"]] },
    order: [["CreatedDate", "DESC"], ["pk_device_model_id", "DESC"]],
    offset: (page - 1) * limit,
    limit,
    raw: true,
  });
  return { data: rows, totalCount: count, pageNumber: page, pageSize: limit };
};

export const addDeviceMakeModel = async ({ device_model_name, fk_device_make_id }, userId) => {
  const name = String(device_model_name || "").trim();
  if (!name || !fk_device_make_id) return { status: 400, message: "device_model_name and fk_device_make_id are required" };
  const dup = await master_device_make_model.findOne({
    where: {
      is_deleted: false,
      [Op.and]: sequelize.where(sequelize.fn("LOWER", sequelize.col("device_model_name")), name.toLowerCase()),
    },
  });
  if (dup) return { status: 409, message: "Device model already exists" };

  const now = new Date();
  const row = await master_device_make_model.create({
    device_model_name: name,
    fk_device_make_id: Number(fk_device_make_id),
    CreatedBy: userId || null,
    UpdatedBy: userId || null,
    CreatedDate: now,
    UpdatedDate: now,
    is_deleted: false,
  });
  return { status: 201, message: "Device model added successfully", data: row };
};

export const updateDeviceMakeModel = async ({ pk_device_model_id, device_model_name, fk_device_make_id }, userId) => {
  const existing = await master_device_make_model.findOne({ where: { pk_device_model_id, is_deleted: false } });
  if (!existing) return { status: 404, message: "Device model not found" };
  const name = String(device_model_name || "").trim();
  if (!name) return { status: 400, message: "device_model_name is required" };
  const dup = await master_device_make_model.findOne({
    where: {
      is_deleted: false,
      pk_device_model_id: { [Op.ne]: existing.pk_device_model_id },
      [Op.and]: sequelize.where(sequelize.fn("LOWER", sequelize.col("device_model_name")), name.toLowerCase()),
    },
  });
  if (dup) return { status: 409, message: "Device model already exists" };

  const modelId = existing.pk_device_model_id;
  const makeId = Number(fk_device_make_id) || existing.fk_device_make_id; // not sent = keep the make
  const makeChanged = makeId !== existing.fk_device_make_id;
  if (makeChanged && !(await master_device_make.count({ where: { pk_device_make_id: makeId, is_deleted: false } }))) {
    return { status: 400, message: "Device make not found" };
  }

  const now = new Date();
  await sequelize.transaction(async (transaction) => {
    await existing.update({
      device_model_name: name, fk_device_make_id: makeId, UpdatedBy: userId || null, UpdatedDate: now,
    }, { transaction });
    if (!makeChanged) return;
    // Devices and plans save make and model together and are matched on both, so they get the new make too
    await portal_device_master.update(
      { fk_device_make_id: makeId, updated_by: userId || null, updated_date: now },
      { where: { fk_device_model_id: modelId }, transaction }
    );
    await account_device_plan.update({ make_id: makeId }, { where: { model_id: modelId }, transaction });
  });
  return { status: 200, message: "Device model updated successfully", data: existing };
};

export const deleteDeviceMakeModel = async ({ pk_device_model_id }, userId) => {
  const existing = await master_device_make_model.findOne({ where: { pk_device_model_id, is_deleted: false } });
  if (!existing) return { status: 404, message: "Device model not found" };
  await existing.update({ is_deleted: true, UpdatedBy: userId || null, UpdatedDate: new Date() });
  return { status: 200, message: "Device model deleted successfully" };
};
