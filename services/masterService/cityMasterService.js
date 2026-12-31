import { Op } from "sequelize";
import { district_master } from "../../models/index.js";
import { queryPage } from "../../utils/listPaging.js";

export const getCityList = async ({ StateId = 0 } = {}, paging = null) => {
  const stateFilter = Number(StateId) > 0 ? "AND d.pk_state_id = :stateId" : "";
  return queryPage(
    `SELECT d.district_id AS city_id,
            d.district_name AS city_name,
            d.pk_state_id AS pk_state_id,
            d.status_id AS status_id,
            s.StateName AS state_name
     FROM district_master d
     LEFT JOIN State_Master s ON d.pk_state_id = s.StateId
     WHERE d.status_id = 1 ${stateFilter}`,
    { orderBy: "city_name, city_id", searchIn: ["city_name", "state_name"], replacements: { stateId: Number(StateId) } },
    paging
  );
};

export const addCity = async ({ pk_state_id, city_name }) => {
  const name = String(city_name || "").trim();
  if (!pk_state_id || !name) return { status: 400, message: "pk_state_id and city_name are required" };

  const dup = await district_master.findOne({ where: { district_name: name, status_id: 1 } });
  if (dup) return { status: 409, message: "City already exists" };

  const row = await district_master.create({
    pk_state_id: Number(pk_state_id),
    district_name: name,
    status_id: 1,
  });
  return { status: 201, message: "City added successfully", data: row };
};

export const updateCity = async ({ city_id, city_name, pk_state_id }) => {
  const name = String(city_name || "").trim();
  if (!city_id || !name) return { status: 400, message: "city_id and city_name are required" };

  const dup = await district_master.findOne({
    where: { district_id: { [Op.ne]: city_id }, district_name: name },
  });
  if (dup) return { status: 409, message: "City already exists" };

  const existing = await district_master.findByPk(city_id);
  if (!existing) return { status: 404, message: "City not found" };

  await existing.update({
    district_name: name,
    pk_state_id: pk_state_id !== undefined ? Number(pk_state_id) : existing.pk_state_id,
    status_id: 1,
  });
  return { status: 200, message: "City updated successfully", data: existing };
};
