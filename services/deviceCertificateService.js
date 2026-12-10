import { randomUUID } from "node:crypto";
import { mkdir, unlink, writeFile } from "node:fs/promises";
import sql from "mssql";
import { deviceResponse } from "../models/deviceModels.js";
import { deviceModels as models } from "../models/deviceTables.js";
import { certificateUploadDto } from "../models/dto/deviceCertificateDtos.js";

const profile = new URL("../uploads/Profile/", import.meta.url);

export function deviceCertificateService(connect) {
    return async (body, actor) => {
        const { id, files } = certificateUploadDto(body);
        const db = await connect();
        const tx = new sql.Transaction(db);
        const created = [];
        await tx.begin(sql.ISOLATION_LEVEL.SERIALIZABLE);
        try {
            const request = tx.request().input("actor",sql.Int,actor).input("arId",sql.BigInt,id);
            const { recordset: [entry] } = await request.query(`
                SELECT TOP (1) c.id,c.backend_certificate,c.vahan_certificate
                FROM ${models.vahan_ar_certificate.table} c WITH(UPDLOCK)
                JOIN ${models.vahan_activation_request.table} a ON a.id=c.fk_ar_id
                WHERE a.id=@arId AND @actor IN (TRY_CONVERT(int,a.fk_created_by),a.fk_owner_id,a.fk_manufacturer_id,a.fk_distributor_Id,a.fk_dealer_id)
                ORDER BY c.id;`);
            if (!entry) {
                await tx.rollback();
                return deviceResponse(204,null,"No Data");
            }
            const update = tx.request().input("id",sql.BigInt,entry.id);
            for (const [key, value] of Object.entries(files)) {
                if (value.name != null && value.name !== entry[key]) throw new TypeError(`Invalid existing ${key} filename.`);
                let name = value.name ?? entry[key];
                if (value.bytes) {
                    await mkdir(profile,{recursive:true});
                    name = (key === "backend_certificate" ? "Bkd_" : "Vahan_") + randomUUID() + ".jpg";
                    const file = new URL(name,profile);
                    await writeFile(file,value.bytes,{flag:"wx"});
                    created.push(file);
                }
                update.input(key,sql.NVarChar(sql.MAX),name);
            }
            await update.query(`UPDATE ${models.vahan_ar_certificate.table}
                SET backend_certificate=@backend_certificate,vahan_certificate=@vahan_certificate,last_update_on=SYSDATETIME()
                WHERE id=@id;`);
            await tx.commit();
            return deviceResponse(200,null,"Data Updated");
        } catch (error) {
            await tx.rollback().catch(()=>{});
            await Promise.allSettled(created.map((file)=>unlink(file)));
            throw error;
        }
    };
}
