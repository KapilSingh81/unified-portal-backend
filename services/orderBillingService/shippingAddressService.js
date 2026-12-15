import { Op, QueryTypes } from "sequelize";
import { sequelize } from "../../config/db.config.js";
import { Shipping_Address } from "../../models/index.js";

export const getShippingAddressList = async ({ user_id } = {}, actor) => {
  const targetUserId = user_id || actor.userId;
  const companyFilter = actor.isSuperAdmin ? "" : "AND sa.company_id = :companyId";
  return sequelize.query(
    `SELECT sa.*, s.StateName, d.district_name AS CityName
     FROM Shipping_Address sa
     LEFT JOIN State_Master s ON sa.pk_state_id = s.StateId
     LEFT JOIN district_master d ON sa.pk_city_id = d.district_id
     WHERE sa.user_id = :userId ${companyFilter} AND sa.IsDeleted = 0
     ORDER BY sa.isDefault DESC, sa.ShipingId DESC`,
    { replacements: { userId: targetUserId, companyId: actor.companyId }, type: QueryTypes.SELECT }
  );
};

export const addShippingAddress = async (dto, actor) => {
  const targetUserId = dto.user_id || actor.userId;
  const dup = await Shipping_Address.findOne({ where: { user_id: targetUserId, OrgName: dto.OrgName, IsDeleted: 0 } });
  if (dup) return { status: 409, message: "Shipping address with this OrgName already exists" };

  const now = new Date();
  const created = await sequelize.transaction(async (transaction) => {
    if (dto.isDefault) {
      await Shipping_Address.update({ isDefault: false }, { where: { user_id: targetUserId, IsDeleted: 0 }, transaction });
    }
    return Shipping_Address.create(
      {
        company_id: actor.companyId,
        user_id: targetUserId,
        OrgName: dto.OrgName || "",
        Address: dto.Address || "",
        pk_city_id: Number(dto.pk_city_id || 0),
        pk_state_id: Number(dto.pk_state_id || 0),
        PinCode: dto.PinCode || "",
        contact_person_name: dto.contact_person_name || "",
        contact_person_email: dto.contact_person_email || "",
        contact_person_mobile: dto.contact_person_mobile || "",
        isDefault: Boolean(dto.isDefault),
        IsDeleted: 0,
        created_date: now,
        updated_date: now,
      },
      { transaction }
    );
  });
  return { status: 201, message: "Shipping address added", data: created };
};

export const updateShippingAddress = async (dto, actor) => {
  const existing = await Shipping_Address.findOne({
    where: { ShipingId: Number(dto.ShipingId), ...(actor.isSuperAdmin ? {} : { company_id: actor.companyId }) },
  });
  if (!existing || existing.IsDeleted) return { status: 404, message: "Shipping address not found" };
  const targetUserId = dto.user_id || existing.user_id || actor.userId;

  if (dto.OrgName) {
    const dup = await Shipping_Address.findOne({
      where: { ShipingId: { [Op.ne]: existing.ShipingId }, user_id: targetUserId, OrgName: dto.OrgName, IsDeleted: 0 },
    });
    if (dup) return { status: 409, message: "Shipping address with this OrgName already exists" };
  }

  await sequelize.transaction(async (transaction) => {
    if (dto.isDefault) {
      await Shipping_Address.update({ isDefault: false }, { where: { user_id: targetUserId, IsDeleted: 0 }, transaction });
    }
    await existing.update(
      {
        OrgName: dto.OrgName ?? existing.OrgName,
        Address: dto.Address ?? existing.Address,
        pk_city_id: dto.pk_city_id !== undefined ? Number(dto.pk_city_id) : existing.pk_city_id,
        pk_state_id: dto.pk_state_id !== undefined ? Number(dto.pk_state_id) : existing.pk_state_id,
        PinCode: dto.PinCode ?? existing.PinCode,
        contact_person_name: dto.contact_person_name ?? existing.contact_person_name,
        contact_person_email: dto.contact_person_email ?? existing.contact_person_email,
        contact_person_mobile: dto.contact_person_mobile ?? existing.contact_person_mobile,
        isDefault: dto.isDefault !== undefined ? Boolean(dto.isDefault) : existing.isDefault,
        updated_date: new Date(),
      },
      { transaction }
    );
  });
  return { status: 200, message: "Shipping address updated", data: existing };
};

export const deleteShippingAddress = async ({ ShipingId, user_id }, actor) => {
  const existing = await Shipping_Address.findOne({
    where: {
      ShipingId: Number(ShipingId),
      user_id: user_id || actor.userId,
      ...(actor.isSuperAdmin ? {} : { company_id: actor.companyId }),
      IsDeleted: 0,
    },
  });
  if (!existing) return { status: 404, message: "Shipping address not found" };
  await existing.update({ IsDeleted: 1, deleted_date: new Date() });
  return { status: 200, message: "Shipping address deleted" };
};
