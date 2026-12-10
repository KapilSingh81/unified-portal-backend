import express from "express";
import { deviceAuth } from "../middleware/deviceAuth.js";
import { requiredText, requiredIds, optionalText, dates } from "../models/dto/deviceActivationDtos.js";
import { maintenanceDtos } from "../models/dto/deviceMaintenanceDtos.js";
import multer from "multer";
import { deviceController } from "../controller/deviceController.js";
import { vahanDeviceService } from "../services/deviceService.js";

const ownershipSchemas = {
    GetVahanSubInfo: {
        type: "object", required: ["device_imei", "EmployeeId"],
        properties: { device_imei: { type: "string" }, EmployeeId: { type: "integer" } },
    },
    vahan_device_unlink_validate: {
        type: "array", items: { type: "object", required: ["device_id", "fk_manufacture_id", "fk_customer_id"],
            properties: Object.fromEntries(["device_id", "fk_manufacture_id", "fk_customer_id"].map((key) => [key, { type: "integer" }])) },
    },
    vahan_device_unlink_validate_bulk: {
        type: "object", required: ["imeiList", "fk_customer_id"],
        properties: { fk_customer_id: { type: "integer" },
            imeiList: { type: "array", items: { type: "object", properties: { imei_no: { type: "string" } } } } },
    },
};

const deleteList = {
    type: "array", items: { type: "object", required: ["device_id", "fk_manufacture_id"],
        properties: Object.fromEntries(["device_id", "fk_manufacture_id", "fk_distributor_id", "fk_dealer_id"]
            .map((key) => [key, { type: "integer" }])) },
};
ownershipSchemas.vahan_device_delete = deleteList;
ownershipSchemas.vahan_device_unlink = deleteList;
ownershipSchemas.vahan_device_unlink_bulk = ownershipSchemas.vahan_device_unlink_validate_bulk;
ownershipSchemas.RemoveDeviceData = {
    type: "object", required: ["device_id"], properties: { device_id: { type: "integer" } },
};

ownershipSchemas.vahan_vehicle_certificate_upload = {
    type: "object",
    required: ["fk_ar_id"],
    properties: {
        fk_ar_id: { type: "integer", format: "int64" },
        backend_certificate_upload: { type: "string", format: "byte" },
        vahan_certificate_upload: { type: "string", format: "byte" },
        backend_certificate: { type: "string" },
        vahan_certificate: { type: "string" },
    },
};

ownershipSchemas.AddVahanSubInfo = {
    type: "object",
    required: [...requiredText, ...requiredIds],
    properties: {
        ...Object.fromEntries([...requiredText, ...optionalText].map((key) => [key, { type: "string" }])),
        ...Object.fromEntries([...requiredIds, "panic_count", "fk_device_id", "fk_dealer_id"].map((key) => [key, { type: "integer" }])),
        ...Object.fromEntries(dates.map((key) => [key, { type: "string", format: "date-time" }])),
        rc_document_upload: { type: "string", format: "byte" },
        aadhar_document_upload: { type: "string", format: "byte" },
    },
};

const actions = [
    ["get", "GetVahanRegistrationTypeList"],
    ...[
        "GetVahanDeviceList",
        "GetUserDeviceInventory",
        "GetUserDeviceInventoryAll",
        "GetVahanDeviceSimStatusList",
        "GetVahanDeviceSimStatusListV2",
        "AddVahanDevice",
        "UpdateVahanDevice",
        ...Object.keys(maintenanceDtos),
        "ModifySimInformation",
        "VahanActivationRequestList",
        "GetDeviceListByRoleUserId",
        ...Object.keys(ownershipSchemas),
    ].map((name) => ["post", name]),
    ["post", "VarifyuploadDeviceData", true],
    ["post", "UploadDeviceData", true],
];

export const devicePaths = Object.fromEntries(actions.map(([method, name, isUpload]) => [
    `/api/Device/${name}`,
    { [method]: {
        tags: ["Device"], operationId: name, servers: [{ url: "/" }],
        security: [{ deviceBearer: [] }],
        ...(method === "post" && !isUpload && !["AddVahanDevice", "UpdateVahanDevice"].includes(name) && !maintenanceDtos[name] && name !== "ModifySimInformation" && !ownershipSchemas[name] && { requestBody: { content: { "application/json": {
            schema: { type: "object", properties: {
                manufacturerId: { type: "integer" }, devicetypeId: { type: "integer" },
                searchTerm: { type: "string" }, pageNumber: { type: "integer" },
                pageSize: { type: "integer" }, onlyWithDeviceStatus: { type: "boolean" },
                maxDevices: { type: "integer" }, delaerId: { type: "integer" }, distributerId: { type: "integer" },
                EmployeeId: { type: "integer" }, StatusId: { type: "integer" },
            } },
        } } } }),
        ...(["AddVahanDevice", "UpdateVahanDevice"].includes(name) && { requestBody: { required: true, content: { "application/json": {
            schema: { type: "object", properties: {
                uid: { type: "string" }, imei: { type: "string" }, iccid: { type: "string" },
                fk_device_type_id: { type: "integer" }, fk_device_make_id: { type: "integer" },
                fk_device_model_id: { type: "integer" }, fk_sim_type_id: { type: "integer" },
                fk_vahan_backend_id: { type: "integer" },
                ...(name === "UpdateVahanDevice" && { device_id: { type: "integer" } }),
            } },
        } } } }),
        ...(name === "ModifySimInformation" && { parameters: [{ name: "iccid", in: "query", required: true, schema: { type: "string" } }] }),
        ...(ownershipSchemas[name] && { requestBody: { required: true, content: { "application/json": { schema: ownershipSchemas[name] } } } }),
        ...(maintenanceDtos[name] && { requestBody: { required: true, content: { "application/json": {
            schema: {
                type: "object",
                required: maintenanceDtos[name].filter((field) => !field.optional).map((field) => field.key),
                properties: Object.fromEntries(maintenanceDtos[name].map(({ key, type, optional }) => [
                    key, {
                        type: type === "int" || type === "bigint" ? "integer" : "string",
                        ...(type === "date" && { format: "date-time" }),
                        ...(type === "bigint" && { format: "int64" }),
                        ...(optional && { nullable: true }),
                    },
                ])),
            },
        } } } }),
        ...(isUpload && {
            parameters: ["fk_device_type_id", "fk_make_id", "fk_model_id", "fk_sim_type_id", "backend_id"]
                .map((name) => ({ name, in: "query", required: true, schema: { type: "integer" } })),
            requestBody: { required: true, content: { "multipart/form-data": {
                schema: { type: "object", required: ["file"], properties: { file: { type: "string", format: "binary" } } },
            } } },
        }),
        responses: {
            200: { description: "Device API response" },
            400: { description: "Invalid filters" },
            401: { description: "VahanGPS bearer token required" },
        },
    } },
]));

export function nativeDeviceRoutes({ connectionString, jwtKey, issuer, audience }) {
    if (!jwtKey || !issuer || !audience || !connectionString) {
        throw new Error("VahanGPS SQL connection and JWT settings are required for native device routes");
    }
    const authorize = deviceAuth({ jwtKey, issuer, audience });
    const controller = deviceController(vahanDeviceService(connectionString));
    const router = express.Router();
    const upload = multer({ limits: { files: 1, fileSize: 5 * 1024 * 1024, fields: 5 } }).single("file");
    for (const [method, name, isUpload] of actions) {
        router[method](`/${name}`, authorize, isUpload ? upload : express.json(["vahan_vehicle_certificate_upload", "AddVahanSubInfo"].includes(name) ? { limit: "14mb" } : {}), controller[name]);
    }
    return router;
}
