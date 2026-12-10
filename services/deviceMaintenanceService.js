import sql from "mssql";
import { deviceResponse } from "../models/deviceModels.js";
import { deviceModels as models } from "../models/deviceTables.js";
import { maintenanceDto } from "../models/dto/deviceMaintenanceDtos.js";

const activation = models.vahan_activation_request.table;
const status = models.vahan_activation_request_status.table;
const details = models.vahan_oem_fitment_certificate_details.table;
const certificate = models.vahan_ar_certificate.table;
const devices = models.vahan_device_master.table;
const sims = models.vahan_sim_master.table;
const orders = models.vahan_order_line_master.table;

const activationMember = "@actor IN (TRY_CONVERT(int,a.fk_created_by), a.fk_owner_id, a.fk_manufacturer_id, a.fk_distributor_Id, a.fk_dealer_id)";
const deviceMember = "d.is_deleted=0 AND @actor IN (d.fk_manufacture_id, d.fk_distributor_id, d.fk_dealer_id, d.created_by)";
const types = { int: sql.Int, bigint: sql.BigInt, text: sql.NVarChar(sql.MAX), date: sql.DateTime2 };

const updates = {
    vahan_update_misdetail: `
        UPDATE record SET invoice_no=@invoice_no, invoice_date=@invoice_date,
            calibration_date=@calibration_date, recalibration=@recalibration,
            panic_count=@panic_count, Installation_date=@Installation_date,
            type_tac_no=@type_tac_no, last_update_time=SYSDATETIME()
        FROM ${details} record
        WHERE record.id=(
            SELECT MIN(f.id) FROM ${details} f JOIN ${activation} a ON a.id=f.fk_ar_id
            WHERE a.id=@fk_ar_id AND ${activationMember}
        );`,
    vahan_update_simdetail: `
        UPDATE record SET first_imsi=@PrimaryImsi, first_sim=@PrimaryMsidn,
            second_imsi=@SecondaryImsi, second_sim=@SecondaryMsidn,
            activated_date=@activated_date, valid_till_date=@valid_till_date
        FROM ${sims} record
        WHERE record.sim_id=(
            SELECT MIN(s.sim_id) FROM ${sims} s JOIN ${devices} d ON d.device_id=s.fk_product_id
            WHERE s.iccid=@iccid AND ${deviceMember}
        );`,
    vahan_update_ar_request_status: `
        UPDATE record SET fk_status=@fk_status, comment=@comment, last_update_time=SYSDATETIME()
        FROM ${status} record
        WHERE record.id=(
            SELECT MIN(s.id) FROM ${status} s JOIN ${activation} a ON a.id=s.fk_ar_id
            WHERE a.id=@fk_ar_id AND ${activationMember}
        );`,
    vahan_sim_provider_update: `
        IF NOT EXISTS (SELECT 1 FROM ${models.sim_integrator_master.table} WHERE integrator_code=@integrator_code)
        BEGIN
            SELECT -1 AS affected;
            RETURN;
        END;
        UPDATE record SET fk_integrator_code=@integrator_code, last_updated_date=SYSDATETIME()
        FROM ${sims} record
        WHERE record.sim_id=(
            SELECT MIN(s.sim_id) FROM ${sims} s JOIN ${devices} d ON d.device_id=s.fk_product_id
            WHERE d.device_id=@device_Id AND ${deviceMember}
        );`,
    DeviceTransfer: `
        UPDATE ${orders} SET fk_distributor_id=@fk_distributor_id,
            fk_dealer_id=@fk_dealer_id, last_update_on=SYSDATETIME()
        WHERE id=@id AND fk_manufacturer_id=@fk_manufacturer_id AND fk_manufacturer_id=@actor;`,
};

export function deviceMaintenanceService(connect) {
    return async (action, body, actor) => {
        const inputs = maintenanceDto(action, body);
        const db = await connect();
        if (action === "vahan_vehicle_ar_request_delete") {
            const transaction = new sql.Transaction(db);
            await transaction.begin(sql.ISOLATION_LEVEL.SERIALIZABLE);
            try {
                const { recordset: [result] } = await transaction.request()
                    .input("actor", sql.Int, actor)
                    .input("id", sql.BigInt, inputs[0].value)
                    .query(`
                        IF EXISTS (SELECT 1 FROM ${activation} a WITH (UPDLOCK) WHERE a.id=@id AND ${activationMember})
                        BEGIN
                            DELETE FROM ${status} WHERE fk_ar_id=@id;
                            DELETE FROM ${details} WHERE fk_ar_id=@id;
                            DELETE FROM ${certificate} WHERE fk_ar_id=@id;
                            DELETE FROM ${activation} WHERE id=@id;
                            SELECT 1 AS affected;
                        END
                        ELSE SELECT 0 AS affected;`);
                await transaction.commit();
                return result.affected ? deviceResponse(200, null, "Activation Request Deleted") : deviceResponse(204, null, "No Data");
            } catch (error) {
                await transaction.rollback();
                throw error;
            }
        }

        const request = db.request().input("actor", sql.Int, actor);
        for (const { key, type, value } of inputs) request.input(key, types[type], value);
        const { recordset: [result] } = await request.query(updates[action] + " SELECT @@ROWCOUNT AS affected;");
        if (result.affected === -1) return deviceResponse(400, null, "Select a valid SIM type.");
        return result.affected ? deviceResponse(200, null, "Data Updated") : deviceResponse(204, null, "No Data");
    };
}
