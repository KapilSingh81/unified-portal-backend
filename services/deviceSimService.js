import sql from "mssql";
import { deviceResponse } from "../models/deviceModels.js";
import { deviceModels } from "../models/deviceTables.js";
import { parseSimRefresh } from "../models/dto/deviceSimDtos.js";

const sims = deviceModels.vahan_sim_master.table;
const devices = deviceModels.vahan_device_master.table;
const scope = "d.is_deleted=0 AND @actor IN (d.fk_manufacture_id,d.fk_distributor_id,d.fk_dealer_id,d.created_by)";

export function deviceSimService(connect) {
    return async (query, actor) => {
        const iccid = parseSimRefresh(query);
        const db = await connect();
        const filter = (request) => request.input("actor", sql.Int, actor).input("iccid", sql.NVarChar(32), iccid);
        const { recordset: [sim] } = await filter(db.request()).query(`
            SELECT TOP (1) s.sim_id FROM ${sims} s JOIN ${devices} d ON d.device_id=s.fk_product_id
            WHERE s.iccid=@iccid AND ${scope} ORDER BY s.sim_id;`);
        if (!sim) return deviceResponse(204,null,"No Data");

        const url = process.env.VAHAN_TAISYS_SIM_URL;
        const key = process.env.VAHAN_TAISYS_SIM_KEY;
        if (!url || !key) return deviceResponse(503,null,"The Taisys SIM provider is not configured.");
        let data;
        try {
            const endpoint = new URL(url);
            if (endpoint.protocol !== "https:" || endpoint.username || endpoint.password) {
                return deviceResponse(503,null,"The Taisys SIM provider configuration is invalid.");
            }
            const response = await fetch(endpoint, {
                method: "POST", redirect: "error", signal: AbortSignal.timeout(10000),
                headers: { "content-type": "application/json" },
                body: JSON.stringify({ k1: key, k2: iccid }),
            });
            if (!response.ok) return deviceResponse(502,null,"The Taisys SIM provider returned an error.");
            const payload = await response.json();
            if (!Array.isArray(payload.resultObj) || payload.resultObj.length !== 1) {
                return deviceResponse(502,null,"The Taisys SIM provider returned unexpected data.");
            }
            data = payload.resultObj[0];
            if (!data || typeof data !== "object") return deviceResponse(502,null,"Invalid SIM data from provider.");
        } catch {
            return deviceResponse(502,null,"The Taisys SIM provider could not be reached.");
        }

        const queryValues = {
            first_sim: data.primaryMSISDN, first_tsp: data.primaryTSP, first_status: data.primaryStatus,
            second_sim: data.fallbackMSISDN, second_tsp: data.fallbackTSP, second_status: data.fallbackStatus,
            card_state: data.cardState, card_status: data.cardStatus,
        };
        const request = filter(db.request()).input("id",sql.BigInt,sim.sim_id);
        for (const [name,value] of Object.entries(queryValues)) {
            if (value != null && typeof value !== "string") return deviceResponse(502,null,"Invalid SIM data from provider.");
            request.input(name,sql.NVarChar(sql.MAX),value ?? null);
        }
        for (const [name, value] of [["activated_date",data.activateOn],["valid_till_date",data.expiredOn]]) {
            if (value && Number.isNaN(Date.parse(value))) return deviceResponse(502,null,"Invalid SIM dates from provider.");
            request.input(name,sql.DateTime2,value ? new Date(value) : null);
        }
        const { recordset: [result] } = await request.query(`
            UPDATE s SET first_sim=@first_sim,first_tsp=@first_tsp,first_status=@first_status,
                second_sim=@second_sim,second_tsp=@second_tsp,second_status=@second_status,card_state=@card_state,
                card_status=@card_status,activated_date=@activated_date,valid_till_date=@valid_till_date,
                last_updated_date=SYSDATETIME()
            FROM ${sims} s JOIN ${devices} d ON d.device_id=s.fk_product_id
            WHERE s.sim_id=@id AND s.iccid=@iccid AND ${scope};
            SELECT @@ROWCOUNT AS affected;`);
        return result.affected ? deviceResponse(200,null,"Data Updated") : deviceResponse(204,null,"No Data");
    };
}
