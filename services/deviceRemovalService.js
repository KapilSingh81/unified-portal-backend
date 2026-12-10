import sql from "mssql";
import { deviceResponse } from "../models/deviceModels.js";
import { deviceModels as model } from "../models/deviceTables.js";

const devices = model.vahan_device_master.table;
const employees = model.EmployeeMaster.table;
const assignments = model.vahan_cust_device_master.table;
const actorMatch = "@actor IN (d.fk_manufacture_id,d.fk_distributor_id,d.fk_dealer_id,d.created_by)";
const owner = "COALESCE(NULLIF(d.fk_dealer_id,0),NULLIF(d.fk_distributor_id,0),NULLIF(d.fk_manufacture_id,0))";
const fields = "uid,imei,iccid,fk_manufacture_id,fk_distributor_id,fk_dealer_id,fk_device_type_id,fk_device_make_id,fk_device_model_id,fk_sim_type_id,ref_no,is_active,is_deleted";
const selected = fields.split(",").map((key) => "d."+key).join(",");
const byId = `OPENJSON(@rows) WITH (device_id int,fk_manufacture_id int,fk_distributor_id int,fk_dealer_id int)`;

export function deviceRemovalService(connect) {
    return async (action, { id, rows, customer }, actor) => {
        const db = await connect();
        const tx = new sql.Transaction(db);
        await tx.begin(sql.ISOLATION_LEVEL.SERIALIZABLE);
        try {
            const request = tx.request().input("actor", sql.Int, actor).input("id", sql.BigInt, id ?? null)
                .input("rows", sql.NVarChar(sql.MAX), JSON.stringify(rows ?? [])).input("customer", sql.Int, customer ?? null);
            let result;
            if (action === "RemoveDeviceData") {
                ({ recordset: [result] } = await request.query(`
                    DECLARE @affected int=0;
                    IF EXISTS(SELECT 1 FROM ${devices} WITH(UPDLOCK) WHERE device_id=@id AND fk_manufacture_id=@actor)
                    BEGIN
                        IF EXISTS(SELECT 1 FROM ${model.vahan_activation_request.table} WHERE fk_device_id=@id)
                          OR EXISTS(SELECT 1 FROM ${model.vahan_order_line_master.table} WHERE fk_device_id=@id)
                        BEGIN
                          SELECT -1 AS affected;
                          RETURN;
                        END;
                        INSERT INTO ${model.vahan_device_master_delete_log.table}
                            (device_id,${fields},created_date,updated_date,deleted_by,deleted_date)
                        SELECT d.device_id,${selected},d.created_date,d.updated_date,@actor,SYSDATETIME()
                        FROM ${devices} d WHERE d.device_id=@id;
                        DELETE FROM ${model.vahan_device_upload.table} WHERE fk_device_id=@id;
                        DELETE FROM ${model.vahan_sim_master.table} WHERE fk_product_id=@id;
                        DELETE FROM ${assignments} WHERE fk_device_id=@id;
                        DELETE FROM ${devices} WHERE device_id=@id AND fk_manufacture_id=@actor;
                        SET @affected=@@ROWCOUNT;
                    END;
                    SELECT @affected AS affected;`));
            } else if (action === "vahan_device_delete") {
                ({ recordset: [result] } = await request.query(`
                    UPDATE d SET is_deleted=1,is_active=0,deleted_by=@actor,updated_date=SYSDATETIME()
                    FROM ${devices} d WHERE d.is_deleted=0 AND ${actorMatch} AND EXISTS (
                        SELECT 1 FROM ${byId} r WHERE r.device_id=d.device_id AND r.fk_manufacture_id=d.fk_manufacture_id
                          AND (r.fk_distributor_id=d.fk_distributor_id OR (r.fk_distributor_id IS NULL AND d.fk_distributor_id IS NULL))
                          AND (r.fk_dealer_id=d.fk_dealer_id OR (r.fk_dealer_id IS NULL AND d.fk_dealer_id IS NULL))
                    );
                    SELECT @@ROWCOUNT AS affected;`));
            } else {
                const filter = action === "vahan_device_unlink_bulk"
                    ? "e.EmpId=@customer AND EXISTS(SELECT 1 FROM OPENJSON(@rows) WITH (imei_no nvarchar(128)) r WHERE r.imei_no=d.imei AND LEN(r.imei_no)>10)"
                    : `EXISTS(SELECT 1 FROM ${byId} r WHERE r.device_id=d.device_id AND r.fk_manufacture_id=d.fk_manufacture_id)`;
                const { recordset } = await request.query(`
                    DECLARE @m TABLE(device_id int PRIMARY KEY, imei nvarchar(max), manufacturer int, distributor int, dealer int);
                    INSERT @m
                    SELECT d.device_id,d.imei,COALESCE(e.fk_manufacturer_id,0),e.fk_distributor_Id,e.fk_delaer_id
                    FROM ${devices} d WITH(UPDLOCK) JOIN ${employees} e ON e.EmpId=${owner}
                    WHERE d.is_deleted=0 AND e.EmpId<>0 AND ${actorMatch} AND ${filter};
                    INSERT INTO ${model.vahan_device_master_log.table} (fk_device_id,${fields},created_date,updated_date)
                    SELECT d.device_id,${selected},SYSDATETIME(),SYSDATETIME() FROM ${devices} d JOIN @m m ON m.device_id=d.device_id;
                    UPDATE d SET fk_manufacture_id=m.manufacturer,fk_distributor_id=m.distributor,fk_dealer_id=m.dealer,
                        updated_by=@actor,updated_date=SYSDATETIME() FROM ${devices} d JOIN @m m ON m.device_id=d.device_id;
                    UPDATE a SET is_active=0,deleted_by=@actor,deleted_date=SYSDATETIME()
                    FROM ${assignments} a JOIN @m m ON m.device_id=a.fk_device_id WHERE a.is_active=1;
                    SELECT imei FROM @m;`);
                result = { affected: recordset.length, imeis: recordset.map((r) => r.imei.toUpperCase()) };
            }
            await tx.commit();
            if (result.affected === -1) return deviceResponse(409, null, "Device is linked to an order or activation.");
            if (action === "vahan_device_unlink_bulk") {
                const changed = new Set(result.imeis);
                const invalid = rows.filter((r) => !changed.has(r.imei_no.toUpperCase()))
                    .map((r) => ({ ...r, d_status: false, remarks: "No matching device for this account." }));
                return deviceResponse(result.affected ? 200 : 400, invalid, result.affected
                    ? `Successfully unlinked ${result.affected} device(s).` : "No device was unlinked.");
            }
            const messages = {
                RemoveDeviceData: "Device deleted successfully (logged)",
                vahan_device_delete: "Device(s) deleted successfully",
                vahan_device_unlink: "Device(s) unlinked successfully",
            };
            return result.affected ? deviceResponse(200, null, messages[action])
                : deviceResponse(204, null, "No matching records found");
        } catch (error) {
            await tx.rollback().catch(() => {});
            throw error;
        }
    };
}
