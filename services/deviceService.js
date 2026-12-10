import sql from "mssql";
import { deviceActivationService } from "./deviceActivationService.js";
import { deviceListService } from "./deviceListService.js";
import { deviceSimService } from "./deviceSimService.js";
import { deviceCertificateService } from "./deviceCertificateService.js";
import { deviceRemovalService } from "./deviceRemovalService.js";
import { deviceOwnershipService } from "./deviceOwnershipService.js";
import { deviceMaintenanceService } from "./deviceMaintenanceService.js";
import { deviceUploadService, deviceWriteService } from "./deviceUploadService.js";
import { deviceModels } from "../models/deviceTables.js";
import { deviceResponse } from "../models/deviceModels.js";

const stockPredicate = `
    v.fk_manufacture_id = @manufacturerId
    AND (@deviceTypeId = 0 OR v.fk_device_type_id = @deviceTypeId)
    AND (@onlyWithStatus = 0 OR NULLIF(LTRIM(RTRIM(v.device_stage)), '') IS NOT NULL)
    AND (@search = '' OR v.uid LIKE @prefix ESCAPE '~'
        OR v.imei LIKE @prefix ESCAPE '~' OR v.iccid LIKE @prefix ESCAPE '~')
`;

export function vahanDeviceService(connectionString) {
    let connection;
    function connect() {
        connection ??= new sql.ConnectionPool(connectionString).connect().catch((error) => {
            connection = undefined;
            throw error;
        });
        return connection;
    }

    return {
        upload: deviceUploadService(connect),
        write: deviceWriteService(connect),
        maintain: deviceMaintenanceService(connect),
        ownership: deviceOwnershipService(connect),
        remove: deviceRemovalService(connect),
        uploadCertificate: deviceCertificateService(connect),
        refreshSim: deviceSimService(connect),
        listByAccount: deviceListService(connect),
        saveActivation: deviceActivationService(connect),
        async listRegistrationTypes() {
            const db = await connect();
            const { recordset } = await db.request().query(`
                SELECT pk_reg_type_id, reg_type_name FROM ${deviceModels.vahan_registration_type_master.table}
            `);
            return recordset.length ? deviceResponse(200, recordset) : deviceResponse(204, null, "No  Data");
        },

        async listInventory(filters, includeAssignments) {
            const { manufacturerId, deviceTypeId, search, pageNumber, pageSize } = filters;
            // Both variants intentionally preserve the order-line join and legacy row multiplicity.
            const relation = includeAssignments ? "s.iccid = d.iccid" : "s.fk_product_id = d.device_id";
            const owner = includeAssignments ? "item.order_for" : "item.fk_distributor_id";
            const activationJoin = includeAssignments
                ? `LEFT JOIN ${deviceModels.vahan_activation_request.table} activation ON activation.fk_device_id = d.device_id`
                : "";
            const scope = `
                FROM ${deviceModels.vahan_device_master.table} d
                JOIN ${deviceModels.vahan_device_upload.table} u ON u.fk_device_id = d.device_id
                JOIN ${deviceModels.vahan_sim_master.table} s ON ${relation}
                JOIN ${deviceModels.sim_integrator_master.table} i ON i.integrator_code = s.fk_integrator_code
                JOIN ${deviceModels.vahan_order_line_master.table} item ON item.fk_device_id = d.device_id
                ${activationJoin}
                WHERE ${owner} = @manufacturerId
                    AND (@deviceTypeId = 0 OR d.fk_device_type_id = @deviceTypeId)
                    AND (@search = '' OR CHARINDEX(LOWER(@search), LOWER(d.imei)) > 0
                        OR CHARINDEX(LOWER(@search), LOWER(d.iccid)) > 0
                        OR CHARINDEX(LOWER(@search), LOWER(d.uid)) > 0
                        OR CHARINDEX(LOWER(@search), LOWER(i.integrator_name)) > 0)
            `;
            const db = await connect();
            const { recordsets } = await db.request()
                .input("manufacturerId", sql.Int, manufacturerId)
                .input("deviceTypeId", sql.Int, deviceTypeId)
                .input("search", sql.NVarChar(sql.MAX), search)
                .input("offset", sql.BigInt, BigInt(pageNumber - 1) * BigInt(pageSize))
                .input("pageSize", sql.Int, pageSize)
                .query(`
                    SELECT COUNT(*) AS totalRecords ${scope};
                    WITH inventoryPage AS (
                        SELECT d.device_id, d.device_stage, d.uid, d.imei, d.iccid,
                            d.fk_manufacture_id, d.fk_device_type_id, u.vahan_sno, u.vahan_string,
                            i.integrator_name, s.first_tsp, s.first_sim, s.second_tsp, s.second_sim,
                            s.card_state, s.card_status, s.activated_date, s.valid_till_date, s.alloted_date
                        ${scope}
                        ORDER BY d.device_id DESC OFFSET @offset ROWS FETCH NEXT @pageSize ROWS ONLY
                    )
                    SELECT p.device_id, CASE WHEN ${Number(includeAssignments)} = 1 THEN p.device_stage END AS device_stage,
                        p.uid, p.imei, p.iccid, p.fk_manufacture_id, p.fk_device_type_id,
                        p.vahan_sno, p.vahan_string, p.integrator_name, p.first_tsp, p.first_sim,
                        p.second_tsp, p.second_sim, p.card_state, p.card_status, p.activated_date,
                        p.valid_till_date, p.alloted_date,
                        a.fk_assigned_by_user_id AS assigned_by_user_id, a.fk_assigned_to_user_id AS assigned_to_user_id,
                        a.assigned_datetime AS assigned_at,
                        CASE WHEN sender.EmpId IS NOT NULL THEN TRIM(CONCAT(sender.FirstName, ' ', sender.LastName)) END AS assigned_by_name,
                        CASE WHEN recipient.EmpId IS NOT NULL THEN TRIM(CONCAT(recipient.FirstName, ' ', recipient.LastName)) END AS assigned_to_name
                    FROM inventoryPage p
                    OUTER APPLY (
                        SELECT TOP (1) fk_assigned_by_user_id, fk_assigned_to_user_id, assigned_datetime
                        FROM ${deviceModels.vahan_cust_device_master.table}
                        WHERE ${Number(includeAssignments)} = 1 AND p.device_stage IS NOT NULL
                            AND fk_device_id = p.device_id AND is_active = 1
                        ORDER BY pk_assigned_id DESC
                    ) a
                    LEFT JOIN ${deviceModels.EmployeeMaster.table} sender ON sender.EmpId = a.fk_assigned_by_user_id
                    LEFT JOIN ${deviceModels.EmployeeMaster.table} recipient ON recipient.EmpId = a.fk_assigned_to_user_id
                    ORDER BY p.device_id DESC;
                `);

            const [[{ totalRecords }], records] = recordsets;
            return records.length
                ? deviceResponse(200, { totalRecords, pageNumber, pageSize, records })
                : deviceResponse(204, null, "No Data");
        },

        async listSimStatus(filters, v2) {
            const { manufacturerId, deviceTypeId, search, pageNumber, pageSize,
                onlyWithStatus, maxDevices, dealerId } = filters;
            const rowLimit = maxDevices || 2147483647;
            const offset = BigInt(pageNumber - 1) * BigInt(pageSize);
            const scope = `
                FROM ${deviceModels.vahan_device_master.table} d
                JOIN ${deviceModels.vahan_device_upload.table} u ON u.fk_device_id = d.device_id
                JOIN ${deviceModels.vahan_sim_master.table} s ON s.iccid = d.iccid
                JOIN ${deviceModels.sim_integrator_master.table} i ON i.integrator_code = s.fk_integrator_code
                WHERE d.fk_manufacture_id = @manufacturerId
                  AND (@deviceTypeId = 0 OR d.fk_device_type_id = @deviceTypeId)
                  AND (@onlyWithStatus = 0 OR NULLIF(LTRIM(RTRIM(d.device_stage)), '') IS NOT NULL)
                  AND (@dealerId = 0 OR d.fk_dealer_id = @dealerId)
                  AND (@search = '' OR CHARINDEX(LOWER(@search), LOWER(d.uid)) > 0
                    OR CHARINDEX(LOWER(@search), LOWER(d.imei)) > 0
                    OR CHARINDEX(LOWER(@search), LOWER(d.iccid)) > 0
                    OR CHARINDEX(LOWER(@search), LOWER(u.vahan_sno)) > 0
                    OR CHARINDEX(LOWER(@search), LOWER(u.vahan_string)) > 0
                    OR CHARINDEX(LOWER(@search), LOWER(i.integrator_name)) > 0)
            `;
            const db = await connect();
            const { recordsets } = await db.request()
                .input("manufacturerId", sql.Int, manufacturerId)
                .input("deviceTypeId", sql.Int, deviceTypeId)
                .input("dealerId", sql.Int, v2 ? dealerId : 0)
                .input("onlyWithStatus", sql.Bit, !v2 && onlyWithStatus)
                .input("search", sql.NVarChar(sql.MAX), search)
                .input("limit", sql.Int, rowLimit)
                .input("offset", sql.BigInt, offset)
                .input("pageSize", sql.Int, pageSize)
                .query(`
                    SELECT COUNT(*) AS totalCount FROM (SELECT TOP (@limit) d.device_id ${scope}) matches;
                    WITH results AS (
                        SELECT TOP (@limit) d.device_id, d.device_stage, d.uid, d.imei, d.iccid,
                            d.fk_manufacture_id, d.fk_device_type_id, d.fk_distributor_id, d.fk_dealer_id,
                            u.vahan_sno, u.vahan_string, i.integrator_name, s.first_tsp, s.first_sim,
                            s.second_tsp, s.second_sim, s.card_state, s.card_status, s.activated_date,
                            s.valid_till_date, s.alloted_date
                        ${scope}
                        ORDER BY d.device_id DESC
                    ), page AS (
                        SELECT * FROM results ORDER BY device_id DESC OFFSET @offset ROWS FETCH NEXT @pageSize ROWS ONLY
                    )
                    SELECT p.*, man.FirstName AS manufacture_name, dist.FirstName AS distributor_name,
                        dealer.FirstName AS dealer_name, a.fk_assigned_by_user_id AS assigned_by_user_id,
                        a.fk_assigned_to_user_id AS assigned_to_user_id, a.assigned_datetime AS assigned_at,
                        CASE WHEN sender.EmpId IS NOT NULL THEN TRIM(CONCAT(sender.FirstName, ' ', sender.LastName)) END AS assigned_by_name,
                        CASE WHEN recipient.EmpId IS NOT NULL THEN TRIM(CONCAT(recipient.FirstName, ' ', recipient.LastName)) END AS assigned_to_name
                    FROM page p
                    LEFT JOIN ${deviceModels.EmployeeMaster.table} man ON man.EmpId = p.fk_manufacture_id
                    LEFT JOIN ${deviceModels.EmployeeMaster.table} dist ON dist.EmpId = p.fk_distributor_id
                    LEFT JOIN ${deviceModels.EmployeeMaster.table} dealer ON dealer.EmpId = p.fk_dealer_id
                    OUTER APPLY (
                        SELECT TOP (1) fk_assigned_by_user_id, fk_assigned_to_user_id, assigned_datetime
                        FROM ${deviceModels.vahan_cust_device_master.table}
                        WHERE fk_device_id = p.device_id AND is_active = 1 AND p.device_stage IS NOT NULL
                        ORDER BY pk_assigned_id DESC
                    ) a
                    LEFT JOIN ${deviceModels.EmployeeMaster.table} sender ON sender.EmpId = a.fk_assigned_by_user_id
                    LEFT JOIN ${deviceModels.EmployeeMaster.table} recipient ON recipient.EmpId = a.fk_assigned_to_user_id
                    ORDER BY p.device_id DESC;
                `);
            const [[{ totalCount }], rows] = recordsets;
            const data = rows.map((row) => {
                const { device_stage, assigned_by_user_id, assigned_to_user_id, assigned_at,
                    assigned_by_name, assigned_to_name, fk_distributor_id, fk_dealer_id,
                    manufacture_name, distributor_name, dealer_name, ...common } = row;
                const start = row.activated_date;
                const end = row.valid_till_date;
                let sim_duration = null;
                if (start && end) {
                    const months = (end.getUTCFullYear() - start.getUTCFullYear()) * 12 +
                        end.getUTCMonth() - start.getUTCMonth() - Number(end.getUTCDate() < start.getUTCDate());
                    sim_duration = `${Math.trunc(months / 12)}Year & ${months % 12} Month`;
                }
                return v2
                    ? { ...common, sim_duration, fk_distributor_id, fk_dealer_id, manufacture_name, distributor_name, dealer_name }
                    : { ...common, sim_duration, device_stage, assigned_by_user_id, assigned_to_user_id, assigned_at, assigned_by_name, assigned_to_name };
            });
            return data.length
                ? deviceResponse(200, { data, totalCount, pageNumber, pageSize })
                : deviceResponse(204, null, "No Data");
        },

        async listStock(filters) {
            const { manufacturerId, deviceTypeId, onlyWithStatus, search, pageNumber, pageSize } = filters;
            const db = await connect();
            const { recordsets } = await db.request()
                .input("manufacturerId", sql.Int, manufacturerId)
                .input("deviceTypeId", sql.Int, deviceTypeId)
                .input("onlyWithStatus", sql.Bit, onlyWithStatus)
                .input("search", sql.NVarChar(sql.MAX), search)
                .input("prefix", sql.NVarChar(sql.MAX), search.replace(/[~%_\[]/g, "~$&") + "%")
                .input("offset", sql.BigInt, BigInt(pageNumber - 1) * BigInt(pageSize))
                .input("pageSize", sql.Int, pageSize)
                .query(`
                    SELECT COUNT(*) AS totalCount
                    FROM ${deviceModels.vahan_device_master.table} v WHERE ${stockPredicate};

                    WITH page AS (
                        SELECT v.device_id FROM ${deviceModels.vahan_device_master.table} v
                        WHERE ${stockPredicate}
                        ORDER BY v.device_id DESC OFFSET @offset ROWS FETCH NEXT @pageSize ROWS ONLY
                    )
                    SELECT v.device_id, v.device_stage, v.uid, v.imei, v.iccid,
                        v.fk_manufacture_id, v.fk_device_type_id, v.fk_distributor_id, v.fk_dealer_id,
                        v.created_date, v.updated_date, v.fk_device_make_id, v.fk_device_model_id,
                        v.fk_sim_type_id, v.fk_vahan_backend_id,
                        a.fk_assigned_by_user_id AS assigned_by_user_id,
                        a.fk_assigned_to_user_id AS assigned_to_user_id,
                        a.assigned_datetime AS assigned_at,
                        CASE WHEN sender.EmpId IS NOT NULL
                            THEN TRIM(CONCAT(sender.FirstName, ' ', sender.LastName)) END AS assigned_by_name,
                        CASE WHEN recipient.EmpId IS NOT NULL
                            THEN TRIM(CONCAT(recipient.FirstName, ' ', recipient.LastName)) END AS assigned_to_name,
                        d.device_subcategory_name AS productName, em.FirstName AS manufactureName,
                        CONCAT(COALESCE(CONVERT(char(6), v.created_date, 12), '000000'), '-', v.device_id) AS arCode,
                        provider.integrator_name AS simProvider, make.device_make_name, model.device_model_name,
                        distributor.FirstName AS distributerName, dealer.FirstName AS dealerName,
                        backend.BackendName AS backendName
                    FROM page
                    JOIN ${deviceModels.vahan_device_master.table} v ON v.device_id = page.device_id
                    JOIN ${deviceModels.vahan_sim_master.table} sim ON sim.fk_product_id = v.device_id
                    JOIN ${deviceModels.EmployeeMaster.table} em ON em.EmpId = v.fk_manufacture_id
                    JOIN ${deviceModels.store_device_subcategory.table} d ON d.pk_device_subcategory_id = v.fk_device_type_id
                    JOIN ${deviceModels.sim_integrator_master.table} provider ON provider.integrator_code = sim.fk_integrator_code
                    LEFT JOIN ${deviceModels.master_device_make.table} make ON make.pk_device_make_id = v.fk_device_make_id
                    LEFT JOIN ${deviceModels.master_device_make_model.table} model ON model.pk_device_model_id = v.fk_device_model_id
                    LEFT JOIN ${deviceModels.EmployeeMaster.table} distributor ON distributor.EmpId = v.fk_distributor_id
                    LEFT JOIN ${deviceModels.EmployeeMaster.table} dealer ON dealer.EmpId = v.fk_dealer_id
                    LEFT JOIN ${deviceModels.Backend_Master.table} backend ON backend.BackendId = v.fk_vahan_backend_id
                    OUTER APPLY (
                        SELECT TOP (1) fk_assigned_by_user_id, fk_assigned_to_user_id, assigned_datetime
                        FROM ${deviceModels.vahan_cust_device_master.table}
                        WHERE fk_device_id = v.device_id AND is_active = 1 AND v.device_stage IS NOT NULL
                        ORDER BY pk_assigned_id DESC
                    ) a
                    LEFT JOIN ${deviceModels.EmployeeMaster.table} sender ON sender.EmpId = a.fk_assigned_by_user_id
                    LEFT JOIN ${deviceModels.EmployeeMaster.table} recipient ON recipient.EmpId = a.fk_assigned_to_user_id
                    ORDER BY v.device_id DESC;
                `);

            const [[{ totalCount }], data] = recordsets;
            return deviceResponse(200, { data, totalCount, pageNumber, pageSize });
        },
    };
}
