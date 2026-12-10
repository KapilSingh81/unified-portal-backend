import sql from "mssql";
import { deviceResponse } from "../models/deviceModels.js";
import { deviceModels as m } from "../models/deviceTables.js";
import { deviceListDto } from "../models/dto/deviceListDtos.js";

const actors = m.EmployeeMaster.table;
const roles = m.RoleMaster.table;
const devices = m.vahan_device_master.table;
const assignments = m.vahan_cust_device_master.table;
const sims = m.vahan_sim_master.table;
const upload = m.vahan_device_upload.table;
const membership = `DECLARE @base int=COALESCE((
    SELECT CASE WHEN r.is_support_group=1 AND e.ParentId>0 THEN e.ParentId ELSE e.EmpId END
    FROM ${actors} e LEFT JOIN ${roles} r ON r.RoleId=e.RoleId WHERE e.EmpId=@actor
),@actor);`;
const pageable = (result, pageNumber, pageSize, activation) => {
    const [[{ total }], records] = result.recordsets;
    const data = activation ? records.map(({device_model,sim_model,vehicle_model,customer_model,ar_status_model,
        ar_certificate_model,ar_oemfitcertificate_model,...row}) => ({
        ...row,
        device_model: JSON.parse(device_model ?? "{}"),
        sim_model: JSON.parse(sim_model ?? "{}"),
        vehicle_model: JSON.parse(vehicle_model ?? "{}"),
        customer_model: JSON.parse(customer_model ?? "{}"),
        ar_status_model: JSON.parse(ar_status_model ?? "{}"),
        ar_certificate_model: JSON.parse(ar_certificate_model ?? "{}"),
        ar_oemfitcertificate_model: JSON.parse(ar_oemfitcertificate_model ?? "{}"),
    })) : records;
    return data.length ? deviceResponse(200, activation
        ? {totalRecords:total,pageNumber,pageSize,records:data}
        : {totalCount:total,pageNumber,pageSize,data}) : deviceResponse(204,null,"No Data");
};

export function deviceListService(connect) {
    return async (body, actor, activation) => {
        const dto = deviceListDto(body);
        const db = await connect();
        const request = db.request().input("actor",sql.Int,actor)
            .input("offset",sql.BigInt,BigInt(dto.pageNumber-1)*BigInt(dto.pageSize))
            .input("take",sql.Int,dto.pageSize).input("search",sql.NVarChar(sql.MAX),dto.search)
            .input("selected",sql.Int,dto.employeeId).input("manufacturer",sql.Int,dto.manufacturerId)
            .input("distributor",sql.Int,dto.distributorId).input("dealer",sql.Int,dto.dealerId)
            .input("status",sql.Int,dto.statusId).input("onlyWithStatus",sql.Bit,dto.onlyWithStatus);

        const deviceSearch = "CHARINDEX(@search,d.uid)>0 OR CHARINDEX(@search,d.imei)>0 OR CHARINDEX(@search,d.iccid)>0";
        if (activation) {
            const scope = `
              FROM ${m.vahan_activation_request.table} a
              JOIN ${devices} d ON d.device_id=a.fk_device_id
              JOIN ${m.RTO_Master.table} rto ON rto.RTOId=a.fk_rto_id
              JOIN ${m.State_Master.table} st ON st.StateId=a.fk_state_id
              JOIN ${m.vahan_activation_request_status.table} ast ON ast.fk_ar_id=a.id
              WHERE d.is_deleted=0
                AND COALESCE(NULLIF(@selected,0),@base) IN (d.fk_manufacture_id,d.fk_distributor_id,d.fk_dealer_id)
                AND (@base IN (d.fk_manufacture_id,d.fk_distributor_id,d.fk_dealer_id) OR TRY_CONVERT(int,a.fk_created_by)=@actor)
                AND (@manufacturer=0 OR d.fk_manufacture_id=@manufacturer)
                AND (@distributor=0 OR d.fk_distributor_id=@distributor)
                AND (@dealer=0 OR d.fk_dealer_id=@dealer)
                AND (@status=0 OR ast.fk_status=@status)
                AND (@search='' OR ${deviceSearch} OR CHARINDEX(@search,a.vehicle_no)>0 OR CHARINDEX(@search,a.permit_holder_name)>0)`;
            const result = await request.query(`
                ${membership}
                SELECT COUNT(*) AS total ${scope};
                WITH page AS (
                    SELECT a.*,d.uid,d.imei,d.iccid,d.fk_manufacture_id AS manufacturer,
                      d.fk_distributor_id AS distributor,d.fk_dealer_id AS dealer,st.StateName,rto.RTOCode,rto.RTOName,
                      ast.id AS status_id,ast.comment,ast.fk_status,ast.creation_time AS status_created,ast.last_update_time
                    ${scope} ORDER BY a.id DESC OFFSET @offset ROWS FETCH NEXT @take ROWS ONLY
                )
                SELECT p.id,p.fk_manufacturer_id AS fkManufacturerId,p.fk_distributor_Id AS fkDistributorId,
                    p.fk_dealer_id AS fkDealerId,p.fk_device_id AS fkDeviceId,p.fk_state_id AS fkStateId,p.fk_rto_id AS fkRtoId,
                    p.permit_holder_name AS permitHolderName,p.permit_holder_mobile AS permitHolderMobile,
                    p.permit_holder_address AS permitHolderAddress,p.permit_holder_aadhar AS permitHolderAadhar,
                    p.vehicle_no AS vehicleNo,p.vehicle_mfg_year AS vehicleMfgYear,p.vehicle_chassis_no AS vehicleChassisNo,
                    p.vehicle_engine_no AS vehicleEngineNo,p.vehicle_make AS vehicleMake,p.vehicle_model AS vehicleModel,
                    '' AS rcDocument,'' AS aadharDocument,'' AS customerName,'' AS orgAddress,'' AS orgName,
                    p.uid,p.imei,p.iccid,b.BackendName AS backendName, CONCAT(p.RTOCode,' [',p.RTOName,']') AS rtoName,
                    CASE WHEN p.fk_status=0 THEN 'Pending' ELSE 'Close' END AS arsStatus,p.creation_time AS creationTime,
                    CONCAT(CONVERT(char(6),p.creation_time,12),'-',p.fk_device_id) AS arValue,
                    p.fk_registration_type AS fkRegistrationType,p.fk_state_backend_map AS fkStateBackendMap,
                    p.StateName AS stateName,p.RTOCode AS rtoCode,man.OrgName AS manufacture_name,
                    dist.OrgName AS distributor_name,dealer.OrgName AS dealer_name,
                    COALESCE(NULLIF(p.dealer,0),NULLIF(p.distributor,0),p.manufacturer) AS fk_owner_id,
                    (SELECT p.iccid,p.imei,p.uid,u.vahan_sno AS vuid FOR JSON PATH, INCLUDE_NULL_VALUES, WITHOUT_ARRAY_WRAPPER) AS device_model,
                    (SELECT s.iccid,s.first_imsi,s.first_sim,s.second_imsi,s.second_sim,s.activated_date,s.valid_till_date,s.card_status
                        FOR JSON PATH, INCLUDE_NULL_VALUES, WITHOUT_ARRAY_WRAPPER) AS sim_model,
                    (SELECT p.vehicle_chassis_no AS vehicleChassisNo,p.vehicle_engine_no AS vehicleEngineNo,p.vehicle_make AS vehicleMake,
                        p.vehicle_mfg_year AS vehicleMfgYear,p.vehicle_model AS vehicleModel,p.vehicle_no AS vehicleNo
                        FOR JSON PATH, INCLUDE_NULL_VALUES, WITHOUT_ARRAY_WRAPPER) AS vehicle_model,
                    (SELECT p.permit_holder_name AS permitHolderName,p.permit_holder_aadhar AS permitHolderAadhar,
                        p.permit_holder_address AS permitHolderAddress,p.permit_holder_mobile AS permitHolderMobile
                        FOR JSON PATH, INCLUDE_NULL_VALUES, WITHOUT_ARRAY_WRAPPER) AS customer_model,
                    (SELECT p.status_id AS id,p.comment,p.status_created AS creation_time,p.id AS fk_ar_id,p.fk_status,p.last_update_time
                        FOR JSON PATH, INCLUDE_NULL_VALUES, WITHOUT_ARRAY_WRAPPER) AS ar_status_model,
                    (SELECT c.id,c.fk_ar_id,c.backend_certificate,c.vahan_certificate,c.creation_time,c.last_update_on
                        FOR JSON PATH, INCLUDE_NULL_VALUES, WITHOUT_ARRAY_WRAPPER) AS ar_certificate_model,
                    (SELECT f.* FOR JSON PATH, INCLUDE_NULL_VALUES, WITHOUT_ARRAY_WRAPPER) AS ar_oemfitcertificate_model
                FROM page p
                LEFT JOIN ${actors} man ON man.EmpId=p.manufacturer
                LEFT JOIN ${actors} dist ON dist.EmpId=p.distributor
                LEFT JOIN ${actors} dealer ON dealer.EmpId=p.dealer
                LEFT JOIN ${m.Backend_Master.table} b ON b.BackendId=p.fk_state_backend_map
                OUTER APPLY(SELECT TOP (1) * FROM ${m.vahan_ar_certificate.table} c WHERE c.fk_ar_id=p.id ORDER BY c.id) c
                OUTER APPLY(SELECT TOP (1) * FROM ${m.vahan_oem_fitment_certificate_details.table} f WHERE f.fk_ar_id=p.id ORDER BY f.id) f
                OUTER APPLY(SELECT TOP (1) * FROM ${sims} s WHERE s.fk_product_id=p.fk_device_id ORDER BY s.sim_id) s
                OUTER APPLY(SELECT TOP (1) vahan_sno FROM ${upload} u WHERE u.fk_device_id=p.fk_device_id) u
                ORDER BY p.id DESC;`);
            return pageable(result,dto.pageNumber,dto.pageSize,true);
        }
        const filter = `
            FROM ${devices} d WHERE d.is_deleted=0
              AND (@base IN (d.fk_manufacture_id,d.fk_distributor_id,d.fk_dealer_id)
                  OR EXISTS(SELECT 1 FROM ${assignments} a WHERE a.fk_device_id=d.device_id AND a.is_active=1
                    AND @actor IN (a.fk_assigned_by_user_id,a.fk_assigned_to_user_id)))
              AND ((@manufacturer=0 AND @distributor=0 AND @dealer=0)
                 OR d.fk_manufacture_id=NULLIF(@manufacturer,0) OR d.fk_distributor_id=NULLIF(@distributor,0)
                 OR d.fk_dealer_id=NULLIF(@dealer,0)
                 OR EXISTS(SELECT 1 FROM ${assignments} a WHERE a.is_active=1 AND a.fk_device_id=d.device_id
                     AND a.fk_assigned_to_user_id=NULLIF(@manufacturer,0)
                     AND @actor IN (a.fk_assigned_by_user_id,a.fk_assigned_to_user_id)))
              AND (@search='' OR ${deviceSearch})
              AND (@onlyWithStatus=0 OR NULLIF(LTRIM(RTRIM(d.device_stage)),'') IS NOT NULL)`;
        const result = await request.query(`
            ${membership}
            SELECT COUNT(*) AS total ${filter};
            WITH page AS (SELECT d.* ${filter} ORDER BY d.device_id DESC OFFSET @offset ROWS FETCH NEXT @take ROWS ONLY)
            SELECT p.device_id,p.device_stage,p.uid,p.imei,p.iccid,p.fk_manufacture_id,p.fk_device_type_id,
                p.fk_distributor_id,p.fk_dealer_id,p.fk_vahan_backend_id,
                a.fk_assigned_by_user_id AS assigned_by_user_id,a.fk_assigned_to_user_id AS assigned_to_user_id,
                a.assigned_datetime AS assigned_at,TRIM(CONCAT(sender.FirstName,' ',sender.LastName)) AS assigned_by_name,
                TRIM(CONCAT(recipient.FirstName,' ',recipient.LastName)) AS assigned_to_name,
                u.vahan_sno,u.vahan_string,i.integrator_name,s.first_tsp,s.first_sim,s.second_tsp,s.second_sim,
                s.card_state,s.card_status,s.activated_date,s.valid_till_date,s.alloted_date,
                man.OrgName AS manufacture_name,dist.OrgName AS distributor_name,dealer.OrgName AS dealer_name,
                mk.device_make_name AS device_make,md.device_model_name AS device_model, b.BackendName AS backendName
            FROM page p
            OUTER APPLY (SELECT TOP (1) vahan_sno,vahan_string FROM ${upload} u WHERE u.fk_device_id=p.device_id) u
            OUTER APPLY (SELECT TOP (1) * FROM ${sims} s WHERE s.fk_product_id=p.device_id ORDER BY s.sim_id) s
            OUTER APPLY (SELECT TOP (1) * FROM ${assignments} a WHERE a.fk_device_id=p.device_id AND a.is_active=1 ORDER BY a.pk_assigned_id DESC) a
            LEFT JOIN ${actors} sender ON sender.EmpId=a.fk_assigned_by_user_id
            LEFT JOIN ${actors} recipient ON recipient.EmpId=a.fk_assigned_to_user_id
            LEFT JOIN ${actors} man ON man.EmpId=p.fk_manufacture_id
            LEFT JOIN ${actors} dist ON dist.EmpId=p.fk_distributor_id
            LEFT JOIN ${actors} dealer ON dealer.EmpId=p.fk_dealer_id
            LEFT JOIN ${m.sim_integrator_master.table} i ON i.integrator_code=s.fk_integrator_code
            LEFT JOIN ${m.master_device_make.table} mk ON mk.pk_device_make_id=p.fk_device_make_id
            LEFT JOIN ${m.master_device_make_model.table} md ON md.pk_device_model_id=p.fk_device_model_id
            LEFT JOIN ${m.Backend_Master.table} b ON b.BackendId=p.fk_vahan_backend_id
            ORDER BY p.device_id DESC;`);
        return pageable(result,dto.pageNumber,dto.pageSize,false);
    };
}
