import { Op } from "sequelize";
import { service_master } from "../../models/index.js";

export const getServiceList = async () =>
  service_master.findAll({ where: { IsDeleted: 0 }, raw: true });

export const addService = async ({ service_name, service_description, min_rate, max_rate }) => {
  const name = String(service_name || "").trim();
  if (!name) return { status: 400, message: "service_name is required" };
  const dup = await service_master.findOne({ where: { service_name: name, IsDeleted: 0 } });
  if (dup) return { status: 409, message: "Service already exists" };

  const row = await service_master.create({
    service_name: name,
    service_description: service_description || "",
    min_rate: Number(min_rate || 0),
    max_rate: Number(max_rate || 0),
    created_date: new Date(),
    IsDeleted: 0,
  });
  return { status: 201, message: "Service added successfully", data: row };
};

export const updateService = async ({ pk_service_id, service_name, service_description, min_rate, max_rate }) => {
  const name = String(service_name || "").trim();
  if (!pk_service_id || !name) return { status: 400, message: "pk_service_id and service_name are required" };
  const dup = await service_master.findOne({
    where: { pk_service_id: { [Op.ne]: pk_service_id }, service_name: name },
  });
  if (dup) return { status: 409, message: "Service already exists" };

  const existing = await service_master.findByPk(pk_service_id);
  if (!existing) return { status: 404, message: "Service not found" };

  await existing.update({
    service_name: name,
    service_description: service_description ?? existing.service_description,
    min_rate: min_rate !== undefined ? Number(min_rate) : existing.min_rate,
    max_rate: max_rate !== undefined ? Number(max_rate) : existing.max_rate,
    updated_date: new Date(),
  });
  return { status: 200, message: "Service updated successfully", data: existing };
};

export const deleteService = async ({ pk_service_id }) => {
  const existing = await service_master.findByPk(pk_service_id);
  if (!existing) return { status: 404, message: "Service not found" };
  await existing.update({ IsDeleted: 1, deleted_date: new Date() });
  return { status: 200, message: "Service deleted successfully" };
};
