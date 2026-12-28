import { sequelize } from "../../config/db.config.js";
import { Op } from "sequelize";
import { Driver, driverFields } from "../../models/master/driverMasterModel.js";

export function validateDriver(body) {
  const data = {};
  for (const [key, field] of Object.entries(driverFields)) {
    const raw = body?.[key] ?? "";
    if (typeof raw !== "string") return { error: "Invalid " + field.label };
    const value = raw.trim();
    if (!value && field.required) return { error: field.label + " is required" };
    if (field.length && value.length > field.length) return { error: field.label + " is too long" };
    if (value && !field.length) {
      const date = new Date(value);
      if (!/^\d{4}-\d{2}-\d{2}$/.test(value) || isNaN(date) || date.toISOString().slice(0, 10) !== value)
        return { error: "Invalid " + field.label };
    }
    if (value && key.endsWith("mobile") && !/^\d{10}$/.test(value))
      return { error: field.label + " must have 10 digits" };
    data[key] = value || null;
  }
  if (data.pincode && !/^\d{6}$/.test(data.pincode)) return { error: "Invalid PIN code" };
  if (data.email && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(data.email)) return { error: "Invalid email" };
  if (data.blood_group && !/^(A|B|AB|O)[+-]$/i.test(data.blood_group)) return { error: "Invalid blood group" };
  if (data.date_of_birth && data.date_of_birth >= new Date().toISOString().slice(0,10))
    return { error: "Date of birth must be in the past" };
  if (data.license_issue_date && data.license_issue_date > data.license_expiry_date)
    return { error: "Licence expiry cannot precede issue date" };
  if (!/^[a-z0-9][a-z0-9 /-]*$/i.test(data.license_number)) return { error: "Invalid licence number" };
  data.license_number = data.license_number.toUpperCase().replace(/\s+/g, "");
  if (typeof body.is_active !== "boolean") return { error: "Select driver status" };
  data.is_active = body.is_active;
  return { data };
}

// Drivers predating customer selection belong to their creator until assigned.
// For Staff (customerIsStaff) also the drivers it added for customers.
const scope = actor => ({
  company_id: actor.companyId, is_deleted: false,
  [Op.and]: [{ [Op.or]: [
    { user_id: actor.customerId },
    { ...(actor.customerIsStaff ? {} : { user_id: null }), CreatedBy: actor.customerId },
  ] }],
});

export function listDrivers(actor, query) {
  const limit = [25, 50, 100].includes(Number(query.pageSize)) ? Number(query.pageSize) : 25;
  const page = Math.min(1000000, Math.max(1, parseInt(query.pageNumber, 10) || 1));
  const where = scope(actor);
  const search = String(query.searchText || "").trim().slice(0, 120);
  if (search) {
    const pattern = "%" + search.replace(/[%_\[]/g, c => "[" + c + "]") + "%";
    where[Op.or] = ["driver_name", "employee_code", "mobile", "license_number", "city"]
      .map(key => ({ [key]: { [Op.like]: pattern } }));
  }
  return Driver.findAndCountAll({
    where, limit, offset: (page - 1) * limit, order: [["pk_driver_id", "DESC"]],
    attributes: ["pk_driver_id", "driver_name", "employee_code", "mobile", "license_number",
      "license_expiry_date", "city", "is_active", "CreatedDate", "UpdatedDate"],
  });
}

export const getDriver = (actor, id) => Driver.findOne({
  where: { ...scope(actor), pk_driver_id: id },
  attributes: ["pk_driver_id", "employee_code", ...Object.keys(driverFields), "is_active"],
});

export const addDriver = (actor, data) => sequelize.transaction(async transaction => {
  const row = await Driver.create({
    ...data, company_id: actor.companyId, user_id: actor.customerId, CreatedBy: actor.userId,
  }, { transaction });
  await row.update({ employee_code: "EMP-" + row.pk_driver_id }, { transaction });
  return row;
});

export function changeDriver(actor, id, data) {
  const changes = data
    ? { ...data, UpdatedBy: actor.userId, UpdatedDate: new Date() }
    : { is_deleted: true, is_active: false, DeletedBy: actor.userId, DeletedDate: new Date() };
  return Driver.update(changes, { where: { ...scope(actor), pk_driver_id: id } });
}
