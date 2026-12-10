import { Op } from "sequelize";
import { complaint_master } from "../../models/index.js";

export const getDeviceComplaintList = async () =>
  complaint_master.findAll({ where: { IsDeleted: 0 }, raw: true });

export const addDeviceComplaint = async ({ complaint_name, complaint_description }) => {
  const name = String(complaint_name || "").trim();
  if (!name) return { status: 400, message: "complaint_name is required" };
  const dup = await complaint_master.findOne({ where: { complaint_name: name, IsDeleted: 0 } });
  if (dup) return { status: 409, message: "Complaint already exists" };

  const row = await complaint_master.create({
    complaint_name: name,
    complaint_description: complaint_description || "",
    created_date: new Date(),
    IsDeleted: 0,
  });
  return { status: 201, message: "Complaint category created", data: row };
};

export const updateDeviceComplaint = async ({ pk_complaint_id, complaint_name, complaint_description }) => {
  const name = String(complaint_name || "").trim();
  if (!pk_complaint_id || !name) return { status: 400, message: "pk_complaint_id and complaint_name are required" };
  const dup = await complaint_master.findOne({
    where: { pk_complaint_id: { [Op.ne]: pk_complaint_id }, complaint_name: name },
  });
  if (dup) return { status: 409, message: "Complaint already exists" };

  const existing = await complaint_master.findByPk(Number(pk_complaint_id));
  if (!existing) return { status: 404, message: "Complaint category not found" };
  await existing.update({
    complaint_name: name,
    complaint_description: complaint_description ?? existing.complaint_description,
    updated_date: new Date(),
  });
  return { status: 200, message: "Complaint category updated", data: existing };
};

export const deleteDeviceComplaint = async ({ pk_complaint_id }) => {
  const existing = await complaint_master.findByPk(Number(pk_complaint_id));
  if (!existing) return { status: 404, message: "Complaint category not found" };
  await existing.update({ IsDeleted: 1, deleted_date: new Date() });
  return { status: 200, message: "Complaint category deleted" };
};
