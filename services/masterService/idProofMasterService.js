import { IdProofTypes } from "../../models/index.js";

export const getIdProofList = async () =>
  IdProofTypes.findAll({ order: [["OrderNo", "ASC"], ["Id", "ASC"]], raw: true });

export const getIdProofById = async (id) => IdProofTypes.findByPk(id, { raw: true });

export const addIdProof = async ({ IdType }) => {
  const name = String(IdType || "").trim();
  if (!name) return { status: 400, message: "IdType is required" };
  const dup = await IdProofTypes.findOne({ where: { IdType: name } });
  if (dup) return { status: 409, message: "ID Proof Type already exists" };

  const row = await IdProofTypes.create({ IdType: name, IPStatus: 1, OrderNo: 0 });
  return { status: 201, message: "ID Proof Type added successfully", data: row };
};

export const updateIdProof = async ({ Id, IdType }) => {
  const existing = await IdProofTypes.findByPk(Id);
  if (!existing) return { status: 404, message: "ID Proof Type not found" };
  await existing.update({ IdType: String(IdType || "").trim() });
  return { status: 200, message: "ID Proof Type updated successfully", data: existing };
};

export const deleteIdProof = async (id) => {
  const existing = await IdProofTypes.findByPk(id);
  if (!existing) return { status: 404, message: "ID Proof Type not found" };
  await existing.destroy();
  return { status: 200, message: "ID Proof Type deleted successfully" };
};
