import { Op, QueryTypes } from "sequelize";
import { sequelize } from "../../config/db.config.js";
import { authority_Master } from "../../models/index.js";

export const getAuthorityList = async () =>
  sequelize.query(
    `SELECT e.authority_Id, e.authority_Name, e.Activated, e.Deleted,
            e.pk_city_id, e.pk_state_id,
            d.district_name AS pk_city_name, s.StateName AS pk_state_name
     FROM authority_Master e
     INNER JOIN State_Master s ON e.pk_state_id = s.StateId
     INNER JOIN district_master d ON e.pk_city_id = d.district_id
     WHERE e.Deleted = 0`,
    { type: QueryTypes.SELECT }
  );

export const addAuthority = async ({ authority_Name, CreatedBy, pk_city_id, pk_state_id }) => {
  const name = String(authority_Name || "").trim();
  if (!name) return { status: 400, message: "authority_Name is required" };
  const dup = await authority_Master.findOne({ where: { authority_Name: name, Deleted: 0 } });
  if (dup) return { status: 409, message: "Authority already exists" };

  const row = await authority_Master.create({
    authority_Name: name,
    pk_city_id: pk_city_id ? Number(pk_city_id) : null,
    pk_state_id: pk_state_id ? Number(pk_state_id) : null,
    CreatedBy: String(CreatedBy ?? ""),
    CreatedDate: new Date(),
    Activated: 1,
    Deleted: 0,
  });
  return { status: 201, message: "Authority added successfully", data: row };
};

export const updateAuthority = async ({
  authority_Id,
  authority_Name,
  Activated,
  UpdatedBy,
  Deleted,
  pk_state_id,
  pk_city_id,
}) => {
  const name = String(authority_Name || "").trim();
  if (!authority_Id || !name) return { status: 400, message: "authority_Id and authority_Name are required" };
  const dup = await authority_Master.findOne({
    where: { authority_Id: { [Op.ne]: authority_Id }, authority_Name: name },
  });
  if (dup) return { status: 409, message: "Authority already exists" };

  const existing = await authority_Master.findByPk(authority_Id);
  if (!existing) return { status: 404, message: "Authority not found" };

  await existing.update({
    authority_Name: name,
    Activated: Activated !== undefined ? Number(Activated) : existing.Activated,
    Deleted: Deleted !== undefined ? Number(Deleted) : existing.Deleted,
    pk_state_id: pk_state_id !== undefined ? Number(pk_state_id) : existing.pk_state_id,
    pk_city_id: pk_city_id !== undefined ? Number(pk_city_id) : existing.pk_city_id,
    UpdatedBy: String(UpdatedBy ?? ""),
    UpdatedDate: new Date(),
  });
  return { status: 200, message: "Authority updated successfully", data: existing };
};
