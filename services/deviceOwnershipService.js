import sql from "mssql";
import { deviceResponse } from "../models/deviceModels.js";
import { deviceModels } from "../models/deviceTables.js";
import { deviceOwnershipDto } from "../models/dto/deviceOwnershipDtos.js";

const devices = deviceModels.vahan_device_master.table;
const employees = deviceModels.EmployeeMaster.table;
const activation = deviceModels.vahan_activation_request.table;
const owner = "COALESCE(NULLIF(d.fk_dealer_id,0), NULLIF(d.fk_distributor_id,0), NULLIF(d.fk_manufacture_id,0))";
const actorScope = "@actor IN (d.fk_manufacture_id, d.fk_distributor_id, d.fk_dealer_id, d.created_by)";

export function deviceOwnershipService(connect) {
    return async (mode, body, actor) => {
        const data = deviceOwnershipDto(body, mode);
        const db = await connect();
        if (mode === "activation") {
            if (typeof data.imei !== "string" || !/^\d{15}$/.test(data.imei)) {
                return deviceResponse(204, null, "Invalid IMEI");
            }
            const { recordset: [device] } = await db.request().input("actor", sql.Int, actor)
                .input("imei", sql.NVarChar(15), data.imei).query(`
                    SELECT TOP (1) ${owner} AS owner,
                        CASE WHEN EXISTS(SELECT 1 FROM ${activation} a WHERE a.fk_device_id=d.device_id) THEN 1 ELSE 0 END AS used
                    FROM ${devices} d WHERE d.imei=@imei AND d.is_deleted=0 AND ${actorScope}
                    ORDER BY d.device_id`);
            if (!device || device.owner !== data.customer) {
                return deviceResponse(204, null, "This IMEI not assigned in this account");
            }
            return device.used ? deviceResponse(204, null, "This IMEI already used")
                : deviceResponse(200, null, "This IMEI free for data entry");
        }
        if (mode === "single") {
            const { recordset: [result] } = await db.request().input("actor", sql.Int, actor)
                .input("rows", sql.NVarChar(sql.MAX), JSON.stringify(data)).query(`
                    SELECT COUNT(*) AS invalid
                    FROM OPENJSON(@rows) WITH (device_id int, fk_manufacture_id int, fk_customer_id int) r
                    WHERE NOT EXISTS (
                        SELECT 1 FROM ${devices} d
                        WHERE d.device_id=r.device_id AND d.fk_manufacture_id=r.fk_manufacture_id
                            AND d.is_deleted=0 AND ${actorScope} AND ${owner}=r.fk_customer_id
                    )`);
            return result.invalid ? deviceResponse(400, null, "Validation failed !")
                : deviceResponse(200, null, "Device(s) validated successfully");
        }
        const { recordsets } = await db.request().input("actor", sql.Int, actor)
            .input("customer", sql.Int, data.customer)
            .input("rows", sql.NVarChar(sql.MAX), JSON.stringify(data.rows.map(({ imei_no }) => imei_no))).query(`
                SELECT TOP (1) EmpId FROM ${employees} WHERE EmpId=@customer;
                SELECT CONVERT(int,r.[key]) AS idx, match.owner
                FROM OPENJSON(@rows) r
                OUTER APPLY (
                    SELECT TOP (1) ${owner} AS owner FROM ${devices} d
                    WHERE d.imei=r.value AND d.is_deleted=0 AND ${actorScope}
                    ORDER BY d.device_id
                ) match;`);
        const [customers, matches] = recordsets;
        if (!customers.length) return deviceResponse(400, null, "Customer Not Found !.");
        const owners = new Map(matches.map((record) => [record.idx, record.owner]));
        const rows = data.rows.map(({ imei_no }, index) => {
            const ownerId = owners.get(index);
            const d_status = imei_no.length > 10 && ownerId === data.customer;
            let remarks = "Validate";
            if (!imei_no) remarks = "Blank IMEI";
            else if (imei_no.length <= 10) remarks = "Invalid IMEI";
            else if (ownerId == null) remarks = imei_no + " (Device not found)";
            else if (!d_status) remarks = imei_no + " (Owner mismatch or link with others customer)";
            return { imei_no, d_status, remarks };
        });
        const valid = rows.filter((row) => row.d_status).length;
        return {
            ...deviceResponse(200, rows, `Validation completed. Valid: ${valid}, Invalid: ${rows.length - valid}`),
            isSuccess: valid === rows.length,
        };
    };
}
