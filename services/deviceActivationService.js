import { randomUUID } from "node:crypto";
import { mkdir, unlink, writeFile } from "node:fs/promises";
import sql from "mssql";
import { deviceResponse } from "../models/deviceModels.js";
import { deviceModels as m } from "../models/deviceTables.js";
import { activationWriteDto, dates, optionalText, requiredIds, requiredText } from "../models/dto/deviceActivationDtos.js";

const profile = new URL("../uploads/Profile/", import.meta.url);
const activation = m.vahan_activation_request.table;
const fitment = m.vahan_oem_fitment_certificate_details.table;
const fields = [...requiredIds, ...requiredText.filter((key)=>key!=="device_imei"), ...optionalText.filter((key)=>key!=="type_tac_no"&&key!=="invoice_no")];

export function deviceActivationService(connect) {
    return async (body, actor) => {
        const row = activationWriteDto(body);
        const db = await connect();
        const tx = new sql.Transaction(db);
        const createdFiles = [];
        await tx.begin(sql.ISOLATION_LEVEL.SERIALIZABLE);
        try {
            const {recordset:[device]} = await tx.request()
                .input("actor",sql.Int,actor).input("imei",sql.NVarChar(15),row.device_imei)
                .input("device",sql.Int,row.fk_device_id)
                .input("dealer",sql.Int,row.fk_dealer_id)
                .query(`SELECT TOP (1) d.device_id,d.fk_manufacture_id,d.fk_dealer_id,d.fk_distributor_id
                    FROM ${m.vahan_device_master.table} d WITH(UPDLOCK)
                    WHERE d.is_deleted=0 AND d.imei=@imei AND (ISNULL(@device,0)=0 OR d.device_id=@device)
                        AND (ISNULL(@dealer,0)=0 OR d.fk_dealer_id=@dealer)
                        AND @actor IN (d.fk_manufacture_id,d.fk_distributor_id,d.fk_dealer_id,d.created_by)
                    ORDER BY d.device_id;`);
            if (!device) {
                await tx.rollback();
                return deviceResponse(204,null,"This IMEI not assigned in this account");
            }
            const request=tx.request().input("device",sql.Int,device.device_id).input("actor",sql.Int,actor)
                .input("manufacturer",sql.Int,device.fk_manufacture_id)
                .input("distributor",sql.Int,device.fk_distributor_id ?? 0)
                .input("dealer",sql.Int,device.fk_dealer_id ?? 0)
                .input("panic_count",sql.Int,row.panic_count)
                .input("invoice_no",sql.NVarChar(sql.MAX),row.invoice_no)
                .input("type_tac_no",sql.NVarChar(sql.MAX),row.type_tac_no);
            for (const key of fields) request.input(key,requiredIds.includes(key)?sql.Int:sql.NVarChar(sql.MAX),row[key]);
            for (const key of dates) request.input(key,sql.DateTime2,row[key]);
            for (const [key,prefix] of [["rc_document","RC_"],["aadhar_document","AADHAR_"]]) {
                let name=null;
                if (row[key+"_upload"]) {
                    await mkdir(profile,{recursive:true});
                    name=prefix+randomUUID()+".jpg";
                    const file=new URL(name,profile);
                    await writeFile(file,row[key+"_upload"],{flag:"wx"});
                    createdFiles.push(file);
                }
                request.input(key,sql.NVarChar(sql.MAX),name);
            }
            const {recordset:[result]}=await request.query(`
                DECLARE @ar bigint,@new bit=0,@now datetime2=SYSDATETIME();
                SELECT TOP (1) @ar=id FROM ${activation} WITH(UPDLOCK) WHERE fk_device_id=@device ORDER BY id;
                IF @ar IS NULL
                BEGIN
                    SET @new=1;
                    INSERT INTO ${activation} (fk_device_id,fk_manufacturer_id,fk_distributor_Id,fk_dealer_id,
                        fk_owner_id,fk_created_by,rc_document,aadhar_document,creation_time,last_update_on,${fields.join(",")})
                    VALUES(@device,@manufacturer,@distributor,@dealer,COALESCE(NULLIF(@dealer,0),NULLIF(@distributor,0),@manufacturer),
                        CONVERT(nvarchar(20),@actor),@rc_document,@aadhar_document,@now,@now,${fields.map((key)=>"@"+key).join(",")});
                    SET @ar=CONVERT(bigint,SCOPE_IDENTITY());
                    INSERT INTO ${m.vahan_activation_request_status.table} (fk_ar_id,fk_status,creation_time,last_update_time)
                    VALUES(@ar,0,@now,@now);
                    INSERT INTO ${m.vahan_ar_certificate.table} (fk_ar_id,creation_time,last_update_on)
                    VALUES(@ar,@now,@now);
                END
                ELSE
                    UPDATE ${activation} SET ${fields.map((key)=>key+"=@"+key).join(",")},
                        rc_document=COALESCE(@rc_document,rc_document),
                        aadhar_document=COALESCE(@aadhar_document,aadhar_document),last_update_on=@now
                    WHERE id=@ar;
                DECLARE @fitment bigint=(SELECT MIN(id) FROM ${fitment} WITH(UPDLOCK) WHERE fk_ar_id=@ar);
                IF @fitment IS NULL
                BEGIN
                    DECLARE @prefix nvarchar(30)=CONCAT('ACT/FTM/',YEAR(@now),'/');
                    DECLARE @seq int=(SELECT COALESCE(MAX(TRY_CONVERT(int,SUBSTRING(invoice_no,LEN(@prefix)+1,20))),0)+1
                        FROM ${fitment} WITH(UPDLOCK,HOLDLOCK) WHERE invoice_no LIKE @prefix+'%');
                    DECLARE @code nvarchar(50)=CONCAT(@prefix,FORMAT(@seq,'000000'));
                    INSERT INTO ${fitment} (fk_ar_id,creation_time,last_update_time,invoice_no,invoice_date,
                        calibration_date,recalibration,panic_count,Installation_date,type_tac_no)
                    VALUES(@ar,@now,@now,@code,@now,COALESCE(@Installation_date,@calibration_date),
                        @recalibration_date,@panic_count,@Installation_date,@type_tac_no);
                END
                ELSE
                    UPDATE ${fitment} SET invoice_no=COALESCE(@invoice_no,invoice_no),
                        invoice_date=COALESCE(@invoice_date,invoice_date),calibration_date=@calibration_date,
                        recalibration=@recalibration_date,panic_count=@panic_count,last_update_time=@now,
                        Installation_date=@Installation_date,type_tac_no=@type_tac_no WHERE id=@fitment;
                SELECT @new AS created;`);
            await tx.commit();
            return deviceResponse(200,null,result.created?"Data Saved":"Data Updated");
        } catch (error) {
            await tx.rollback().catch(()=>{});
            await Promise.allSettled(createdFiles.map((file)=>unlink(file)));
            throw error;
        }
    };
}
