import fs from "fs";
import path from "path";
import crypto from "crypto";
import multer from "multer";
import XLSX from "xlsx";
import { QueryTypes } from "sequelize";
import { sequelize } from "../config/db.config.js";
import { cust_device_master, customer_payment } from "../models/index.js";
import ResponseService from "./httpService.js";

/** Maps a structured service result `{ status, message, data }` onto ResponseService. */
export const respond = (res, result) => {
  if (result.status === 201) return ResponseService.created(res, result.data ?? null, result.message);
  if (result.status >= 400) return ResponseService.error(res, result.message, result.data ?? null, result.status);
  return ResponseService.success(res, result.message, result.data ?? null);
};

/** Returns current Date for SQL writes. */
export const now = () => new Date();

/** Parses dd-MM-yyyy or ISO date string safely into a Date or null. */
export const parseFlexibleDate = (val) => {
  if (!val) return null;
  if (val instanceof Date) return Number.isNaN(val.getTime()) ? null : val;
  const s = String(val).trim();
  const ddmmyyyy = s.match(/^(\d{2})-(\d{2})-(\d{4})$/);
  if (ddmmyyyy) {
    const [, dd, mm, yyyy] = ddmmyyyy;
    const d = new Date(`${yyyy}-${mm}-${dd}T00:00:00.000Z`);
    return Number.isNaN(d.getTime()) ? null : d;
  }
  const d = new Date(s);
  return Number.isNaN(d.getTime()) ? null : d;
};

/** Reads a required .env value; the error names the missing key. */
export const requireEnv = (name) => {
  const value = process.env[name]?.trim();
  if (!value) throw new Error(`${name} is not set in .env`);
  return value;
};

/** Formats Date to dd-MM-yyyy. */
export const formatDDMMYYYY = (val) => {
  if (!val) return null;
  const d = val instanceof Date ? val : new Date(val);
  if (Number.isNaN(d.getTime())) return null;
  const dd = String(d.getDate()).padStart(2, "0");
  const mm = String(d.getMonth() + 1).padStart(2, "0");
  const yyyy = d.getFullYear();
  return `${dd}-${mm}-${yyyy}`;
};

/** Saves a base64 string or Buffer into `uploads/<folder>` and returns its generated filename. */
export const saveUploadedAsset = (fileOrBase64, folder, prefix, ext = ".jpg") => {
  if (!fileOrBase64) return null;
  let buffer = null;
  if (Buffer.isBuffer(fileOrBase64)) {
    buffer = fileOrBase64;
  } else if (typeof fileOrBase64 === "string" && fileOrBase64.trim()) {
    const cleaned = fileOrBase64.replace(/^data:[^;]+;base64,/, "");
    buffer = Buffer.from(cleaned, "base64");
  }
  if (!buffer || buffer.length === 0) return null;

  const dir = path.resolve(process.cwd(), "uploads", folder);
  fs.mkdirSync(dir, { recursive: true });
  const fileName = `${prefix}_${crypto.randomUUID()}${ext}`;
  fs.writeFileSync(path.join(dir, fileName), buffer);
  return fileName;
};

/**
 * Recursive CTE fetching the user hierarchy from `user_master` + `role_master`
 * inside the unified company-user tree.
 */
export const getCompanyUserHierarchy = async (rootUserId, companyId = null) => {
  const companyFilter = companyId ? "AND u.company_id = :companyId" : "";
  return sequelize.query(
    `WITH UserCTE AS (
      SELECT id, first_name, last_name, user_name, email, contact, role_id, company_id, parentId, 0 AS Level
      FROM user_master
      WHERE id = :rootUserId AND is_deleted = 0
      UNION ALL
      SELECT u.id, u.first_name, u.last_name, u.user_name, u.email, u.contact, u.role_id, u.company_id, u.parentId, c.Level + 1
      FROM user_master u
      INNER JOIN UserCTE c ON u.parentId = c.id
      WHERE u.is_deleted = 0 ${companyFilter}
    )
    SELECT c.id, c.first_name, c.last_name, c.user_name, c.email, c.contact,
           c.role_id, COALESCE(NULLIF(r.rolename, ''), r.name) AS role_name, c.company_id, c.parentId, c.Level
    FROM UserCTE c
    LEFT JOIN role_master r ON c.role_id = r.id
    OPTION (MAXRECURSION 100)`,
    { replacements: { rootUserId, companyId }, type: QueryTypes.SELECT }
  );
};

/** Generates sequential voucher numbers by payment mode. */
export const generateVoucherNo = async (trnId) => {
  let bookId = "";
  if (Number(trnId) === 1) bookId = "OL";
  else if (Number(trnId) === 2) bookId = "BR";
  else if (Number(trnId) === 3) bookId = "CR";

  const count = await customer_payment.count({
    where: { payment_mode_id: Number(trnId) },
  });
  return `${bookId}${count + 1}`;
};

/** Links a device to a company user inside an optional Sequelize transaction. */
export const linkDeviceWithCustomer = async (
  deviceId,
  fromUserId,
  toUserId,
  companyId,
  createdBy,
  transaction = null
) => {
  const alreadyLinked = await cust_device_master.findOne({
    where: {
      fk_device_id: deviceId,
      fk_assigned_by_user_id: fromUserId,
      fk_assigned_to_user_id: toUserId,
      is_active: true,
    },
    transaction,
  });

  if (alreadyLinked) {
    return { isSuccess: false, message: "Device already linked." };
  }

  await cust_device_master.update(
    {
      is_active: false,
      deleted_by: createdBy,
      deleted_date: new Date(),
    },
    {
      where: { fk_device_id: deviceId },
      transaction,
    }
  );

  await cust_device_master.create(
    {
      company_id: companyId,
      fk_device_id: deviceId,
      fk_assigned_by_user_id: fromUserId,
      fk_assigned_to_user_id: toUserId,
      created_by: createdBy,
      created_date: new Date(),
      assigned_datetime: new Date(),
      is_active: true,
    },
    { transaction }
  );

  return { isSuccess: true, message: "Linked" };
};

/** Delinks a device from assigned users inside an optional Sequelize transaction. */
export const deLinkDeviceWithCustomer = async (deviceId, createdBy, transaction = null) => {
  const exists = await cust_device_master.count({
    where: { fk_device_id: deviceId },
    transaction,
  });
  if (!exists) {
    return { isSuccess: false, message: "Device not found." };
  }

  await cust_device_master.update(
    {
      is_active: false,
      deleted_by: createdBy,
      deleted_date: new Date(),
    },
    {
      where: { fk_device_id: deviceId },
      transaction,
    }
  );

  return { isSuccess: true, message: "Device delinked successfully." };
};

/** Reads an uploaded Excel/CSV buffer into a 2D array of rows (header + data). */
export const parseExcelRows = (buffer) => {
  const workbook = XLSX.read(buffer, { type: "buffer" });
  const firstSheetName = workbook.SheetNames[0];
  if (!firstSheetName) return [];
  const sheet = workbook.Sheets[firstSheetName];
  return XLSX.utils.sheet_to_json(sheet, { header: 1, defval: "" });
};

/** Reads an uploaded Excel/CSV buffer into an array of objects keyed by header row. */
export const parseExcelObjects = (buffer) => {
  const workbook = XLSX.read(buffer, { type: "buffer" });
  const firstSheetName = workbook.SheetNames[0];
  if (!firstSheetName) return [];
  const sheet = workbook.Sheets[firstSheetName];
  return XLSX.utils.sheet_to_json(sheet, { defval: "" });
};

/** Memory multer uploader for Excel/CSV imports. */
export const excelUpload = multer({
  storage: multer.memoryStorage(),
  limits: { fileSize: 15 * 1024 * 1024 },
});

/** Disk multer uploader saving under `uploads/<folder>`. */
export const createDiskUpload = (folder) => {
  const destDir = path.resolve(process.cwd(), "uploads", folder);
  fs.mkdirSync(destDir, { recursive: true });
  return multer({
    storage: multer.diskStorage({
      destination: (_req, _file, cb) => cb(null, destDir),
      filename: (_req, file, cb) => {
        const ext = path.extname(file.originalname || "");
        const base = path.basename(file.originalname || "file", ext).replace(/[^a-zA-Z0-9_-]/g, "_");
        cb(null, `${base}_${Date.now()}${ext}`);
      },
    }),
    limits: { fileSize: 20 * 1024 * 1024 },
  });
};

/** Sends SMS using configured SMS gateway. */
export const sendSms = async (mobile, message) => {
  const smsBaseUrl = process.env.SMS_URL || "http://www.smsdealnow.com/api/pushsms";
  const smsUser = process.env.SMS_USER || "skylabs";
  const smsPassword = process.env.SMS_PASSWORD || "skylabs@123";
  const smsSender = process.env.SMS_SENDER || "SKYLBS";
  if (!mobile) return { ok: false, error: "Mobile is required" };
  try {
    const params = new URLSearchParams({
      user: smsUser,
      authkey: smsPassword,
      sender: smsSender,
      mobile: String(mobile),
      text: String(message),
      rpt: "1",
    });
    const res = await fetch(`${smsBaseUrl}?${params.toString()}`, {
      signal: AbortSignal.timeout(10000),
    });
    const text = await res.text();
    return { ok: res.ok, response: text };
  } catch (err) {
    return { ok: false, error: err.message };
  }
};

/** Appends a line to daily API file log. */
export const appendPortalLog = (prefix, line) => {
  try {
    const logDir = path.resolve(process.cwd(), "logs");
    fs.mkdirSync(logDir, { recursive: true });
    const d = new Date();
    const stamp = `${d.getFullYear()}${String(d.getMonth() + 1).padStart(2, "0")}${String(d.getDate()).padStart(2, "0")}`;
    const file = path.join(logDir, `${prefix}_${stamp}.log`);
    fs.appendFileSync(file, `${new Date().toISOString()} | ${line}\n`, "utf8");
  } catch {
    // ignore logging failure
  }
};
