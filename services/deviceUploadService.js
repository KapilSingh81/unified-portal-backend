import ExcelJS from "exceljs";
import sql from "mssql";
import { deviceResponse } from "../models/deviceModels.js";
import { deviceModels } from "../models/deviceTables.js";
import { uploadReferences, deviceRowErrors, deviceWriteDto } from "../models/dto/deviceDtos.js";

const { vahan_device_master, vahan_sim_master, store_device_subcategory, master_device_make,
    master_device_make_model, sim_integrator_master, Backend_Master } = deviceModels;

async function readRows(buffer, references, userId) {
    if (!buffer) throw new TypeError("No file provided.");
    const book = new ExcelJS.Workbook();
    try {
        await book.xlsx.load(buffer);
    } catch {
        throw new TypeError("Expected a valid .xlsx workbook.");
    }
    const sheet = book.worksheets[0];
    if (!sheet) return [];
    const rows = [];
    sheet.eachRow((row, number) => {
        if (number === 1) return;
        if (rows.length >= 1000) throw new TypeError("The upload can contain at most 1,000 devices.");
        rows.push({
            uid: row.getCell(1).text.trim(), imei: row.getCell(2).text.trim(),
            iccid: row.getCell(3).text.trim(), ref_no: row.getCell(4).text.trim(),
            ...references, fk_manufacture_id: userId,
        });
    });
    return rows;
}

async function referenceError(request, refs) {
    const { recordset: [row] } = await request
        .input("product", sql.Int, refs.fk_device_type_id)
        .input("make", sql.Int, refs.fk_device_make_id)
        .input("model", sql.Int, refs.fk_device_model_id)
        .input("sim", sql.Int, refs.fk_sim_type_id)
        .input("backend", sql.Int, refs.fk_vahan_backend_id)
        .query(`SELECT CASE
            WHEN NOT EXISTS (SELECT 1 FROM ${store_device_subcategory.table} WHERE pk_device_subcategory_id=@product AND IsDeleted=0)
                THEN 'Select a valid product.'
            WHEN NOT EXISTS (SELECT 1 FROM ${master_device_make.table} WHERE pk_device_make_id=@make AND is_deleted=0)
                THEN 'Select a valid device make.'
            WHEN NOT EXISTS (SELECT 1 FROM ${master_device_make_model.table} WHERE pk_device_model_id=@model AND fk_device_make_id=@make AND is_deleted=0)
                THEN 'Select a device model that belongs to the selected make.'
            WHEN NOT EXISTS (SELECT 1 FROM ${sim_integrator_master.table} WHERE integrator_code=@sim)
                THEN 'Select a valid SIM type.'
            WHEN NOT EXISTS (SELECT 1 FROM ${Backend_Master.table} WHERE BackendId=@backend AND IsDeleted=0)
                THEN 'Select a valid backend.'
        END AS error;`);
    return row.error;
}

const rowSource = `OPENJSON(@devices) WITH (
    uid nvarchar(128), imei nvarchar(128), iccid nvarchar(128), ref_no nvarchar(max),
    fk_device_type_id int, fk_device_make_id int, fk_device_model_id int,
    fk_sim_type_id int, fk_vahan_backend_id int, fk_manufacture_id int
)`;

async function duplicates(request, rows, exclude = 0) {
    const { recordset } = await request.input("devices", sql.NVarChar(sql.MAX), JSON.stringify(rows)).input("exclude", sql.Int, exclude).query(`
        SELECT r.uid, r.imei, r.iccid,
            CASE WHEN EXISTS (SELECT 1 FROM ${vahan_device_master.table} d WHERE d.uid = r.uid AND d.device_id<>@exclude) THEN 1 ELSE 0 END AS uidExists,
            CASE WHEN EXISTS (SELECT 1 FROM ${vahan_device_master.table} d WHERE d.imei = r.imei AND d.device_id<>@exclude) THEN 1 ELSE 0 END AS imeiExists,
            CASE WHEN EXISTS (SELECT 1 FROM ${vahan_device_master.table} d WHERE d.iccid = r.iccid AND d.device_id<>@exclude) THEN 1 ELSE 0 END AS iccidExists
        FROM ${rowSource} r
    `);
    const existing = new Map(recordset.map((r) => [JSON.stringify([r.uid, r.imei, r.iccid]), r]));
    const keys = ["uid", "imei", "iccid"];
    const counts = Object.fromEntries(keys.map((key) => [key, new Map()]));
    for (const row of rows) for (const key of keys) {
        const value = row[key].toUpperCase();
        counts[key].set(value, (counts[key].get(value) ?? 0) + 1);
    }
    return rows.map((row) => {
        const errors = deviceRowErrors(row);
        const stored = existing.get(JSON.stringify([row.uid, row.imei, row.iccid]));
        for (const key of keys) {
            if (row[key] && (stored?.[key + "Exists"] || counts[key].get(row[key].toUpperCase()) > 1)) {
                errors.push("Duplicate " + key.toUpperCase());
            }
        }
        return { ...row, remarks: errors.length ? errors.join(", ") : "Valid" };
    });
}

async function insertDevices(request, rows) {
    return request.input("devices", sql.NVarChar(sql.MAX), JSON.stringify(rows)).query(`
        DECLARE @inserted TABLE (device_id int, iccid nvarchar(max), sim_type int, backend int);
        INSERT INTO ${vahan_device_master.table} (uid, imei, iccid, ref_no, fk_manufacture_id,
            fk_device_type_id, fk_device_make_id, fk_device_model_id, fk_sim_type_id, fk_vahan_backend_id,
            created_by, created_date, updated_date, device_stage, is_active, is_deleted)
        OUTPUT inserted.device_id, inserted.iccid, inserted.fk_sim_type_id, inserted.fk_vahan_backend_id INTO @inserted
        SELECT r.uid, r.imei, r.iccid, NULLIF(r.ref_no,''), r.fk_manufacture_id,
            r.fk_device_type_id, r.fk_device_make_id, r.fk_device_model_id, r.fk_sim_type_id, r.fk_vahan_backend_id,
            r.fk_manufacture_id, SYSDATETIME(), SYSDATETIME(), 'Available', 1, 0
        FROM ${rowSource} r;
        INSERT INTO ${vahan_sim_master.table} (fk_product_id, iccid, fk_integrator_code, fk_vahan_backend_id,
            created_date, last_updated_date, card_state, filter_key, is_updated)
        SELECT device_id, iccid, sim_type, backend, SYSDATETIME(), SYSDATETIME(), 'INACTIVE', 'INACTIVE', 0
        FROM @inserted;
        SELECT d.* FROM ${vahan_device_master.table} d JOIN @inserted i ON i.device_id = d.device_id;
    `);
}

export function deviceWriteService(connect) {
    return async (body, userId, update) => {
        const row = deviceWriteDto(body, update);
        const errors = deviceRowErrors(row);
        if (errors.length) throw new TypeError(errors.join(", "));

        const db = await connect();
        const tx = new sql.Transaction(db);
        await tx.begin(sql.ISOLATION_LEVEL.SERIALIZABLE);
        let committed = false;
        try {
            if (update) {
                const { recordset: [device] } = await tx.request().input("id", sql.Int, row.device_id)
                    .query(`SELECT fk_manufacture_id, fk_device_type_id, created_by
                        FROM ${vahan_device_master.table} WHERE device_id=@id AND is_deleted=0`);
                if (!device) return deviceResponse(204, null, "No Data");
                if (Number(device.created_by ?? device.fk_manufacture_id) !== userId &&
                    Number(device.fk_manufacture_id) !== userId) {
                    return deviceResponse(403, null, "Only the device owner can update this device.");
                }
                row.fk_device_type_id ??= device.fk_device_type_id;
            }
            const error = await referenceError(tx.request(), row);
            if (error) return { ...deviceResponse(400, null, error), isValid: false };
            const [check] = await duplicates(tx.request(), [row], row.device_id ?? 0);
            if (check.remarks !== "Valid") return deviceResponse(409, null, check.remarks);

            let recordset;
            if (update) {
                const request = tx.request().input("actor", sql.Int, userId);
                for (const key of ["device_id", "fk_device_type_id", "fk_device_make_id", "fk_device_model_id", "fk_sim_type_id", "fk_vahan_backend_id"]) {
                    request.input(key, sql.Int, row[key]);
                }
                for (const key of ["uid", "imei", "iccid"]) request.input(key, sql.NVarChar(128), row[key]);
                ({ recordset } = await request.query(`
                    UPDATE ${vahan_device_master.table} SET uid=@uid, imei=@imei, iccid=@iccid,
                        fk_device_type_id=@fk_device_type_id, fk_device_make_id=@fk_device_make_id,
                        fk_device_model_id=@fk_device_model_id, fk_sim_type_id=@fk_sim_type_id,
                        fk_vahan_backend_id=@fk_vahan_backend_id, updated_by=@actor, updated_date=SYSDATETIME()
                    WHERE device_id=@device_id;
                    UPDATE ${vahan_sim_master.table} SET iccid=@iccid, fk_integrator_code=@fk_sim_type_id,
                        fk_vahan_backend_id=@fk_vahan_backend_id, last_updated_date=SYSDATETIME()
                    WHERE sim_id=(SELECT TOP (1) sim_id FROM ${vahan_sim_master.table} WHERE fk_product_id=@device_id ORDER BY sim_id);
                    SELECT * FROM ${vahan_device_master.table} WHERE device_id=@device_id;
                `));
            } else {
                ({ recordset } = await insertDevices(tx.request(), [{ ...row, fk_manufacture_id: userId, ref_no: String(userId) }]));
            }
            await tx.commit();
            committed = true;
            return deviceResponse(200, recordset[0], update ? "Data Updated" : "Data Saved");
        } finally {
            if (!committed) await tx.rollback();
        }
    };
}

export function deviceUploadService(connect) {
    return async (file, query, userId, write) => {
        const refs = uploadReferences(query);
        const rows = await readRows(file?.buffer, refs, userId);
        if (!rows.length) return deviceResponse(204, null, "No data found in file!");
        const db = await connect();
        const tx = write ? new sql.Transaction(db) : null;
        if (tx) await tx.begin(sql.ISOLATION_LEVEL.SERIALIZABLE);
        const request = () => tx ? tx.request() : db.request();
        let committed = false;
        try {
            const error = await referenceError(request(), refs);
            if (error) return { ...deviceResponse(400, null, error), isValid: false };
            const results = await duplicates(request(), rows);
            if (results.some((row) => row.remarks !== "Valid")) {
                return {
                    ...deviceResponse(write ? 400 : 200, results, "Some devices have validation errors. Please review the remarks."),
                    isSuccess: false,
                };
            }
            if (!tx) return deviceResponse(200, results, "All devices validated successfully!");
            await insertDevices(request(), rows);
            await tx.commit();
            committed = true;
            return deviceResponse(200, null, `Inserted ${rows.length} records`);
        } finally {
            if (tx && !committed) await tx.rollback();
        }
    };
}
