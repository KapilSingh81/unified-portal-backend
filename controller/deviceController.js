import { deviceRemovalDto } from "../models/dto/deviceOwnershipDtos.js";
import { deviceResponse } from "../models/deviceModels.js";
import { stockFilters } from "../models/dto/deviceDtos.js";

export function deviceController(service) {
    function handle(read, withFilters = true) {
        return async (req, res) => {
            let filters;
            if (withFilters) {
                try {
                    filters = stockFilters(req.body);
                } catch (error) {
                    return res.status(400).json(deviceResponse(400, null, error.message));
                }
            }
            try {
                return res.json(await read(filters));
            } catch (error) {
                console.error("Device request failed:", error.code ?? error.name);
                return res.status(500).json(deviceResponse(500, null, "Unable to read VahanGPS device data"));
            }
        };
    }

    function writeOperation(action) {
        return async (req, res) => {
            const userId = req.userId;
            if (!Number.isInteger(userId) || userId <= 0 || userId > 2147483647) {
                return res.status(401).json(deviceResponse(401));
            }
            try {
                return res.json(await action(req, userId));
            } catch (error) {
                if (error instanceof TypeError) return res.status(400).json(deviceResponse(400, null, error.message));
                console.error("Device write failed:", error.code ?? error.name);
                return res.status(500).json(deviceResponse(500, null, "Could not process the device operation"));
            }
        };
    }

    return {
        AddVahanSubInfo: writeOperation((req, actor) => service.saveActivation(req.body, actor)),
        VahanActivationRequestList: writeOperation((req, actor) => service.listByAccount(req.body, actor, true)),
        GetDeviceListByRoleUserId: writeOperation((req, actor) => service.listByAccount(req.body, actor, false)),
        ModifySimInformation: writeOperation((req, actor) => service.refreshSim(req.query, actor)),
        vahan_vehicle_certificate_upload: writeOperation((req, actor) => service.uploadCertificate(req.body, actor)),
        RemoveDeviceData: writeOperation((req, actor) => service.remove("RemoveDeviceData", deviceRemovalDto(req.body, "RemoveDeviceData"), actor)),
        vahan_device_delete: writeOperation((req, actor) => service.remove("vahan_device_delete", deviceRemovalDto(req.body, "vahan_device_delete"), actor)),
        vahan_device_unlink: writeOperation((req, actor) => service.remove("vahan_device_unlink", deviceRemovalDto(req.body, "vahan_device_unlink"), actor)),
        vahan_device_unlink_bulk: writeOperation((req, actor) => service.remove("vahan_device_unlink_bulk", deviceRemovalDto(req.body, "vahan_device_unlink_bulk"), actor)),
        GetVahanSubInfo: writeOperation((req, actor) => service.ownership("activation", req.body, actor)),
        vahan_device_unlink_validate: writeOperation((req, actor) => service.ownership("single", req.body, actor)),
        vahan_device_unlink_validate_bulk: writeOperation((req, actor) => service.ownership("bulk", req.body, actor)),
        DeviceTransfer: writeOperation((req, actor) => service.maintain("DeviceTransfer", req.body, actor)),
        vahan_update_misdetail: writeOperation((req, actor) => service.maintain("vahan_update_misdetail", req.body, actor)),
        vahan_update_simdetail: writeOperation((req, actor) => service.maintain("vahan_update_simdetail", req.body, actor)),
        vahan_update_ar_request_status: writeOperation((req, actor) => service.maintain("vahan_update_ar_request_status", req.body, actor)),
        vahan_vehicle_ar_request_delete: writeOperation((req, actor) => service.maintain("vahan_vehicle_ar_request_delete", req.body, actor)),
        vahan_sim_provider_update: writeOperation((req, actor) => service.maintain("vahan_sim_provider_update", req.body, actor)),
        VarifyuploadDeviceData: writeOperation((req, userId) => service.upload(req.file, req.query, userId, false)),
        UploadDeviceData: writeOperation((req, userId) => service.upload(req.file, req.query, userId, true)),
        AddVahanDevice: writeOperation((req, userId) => service.write(req.body, userId, false)),
        UpdateVahanDevice: writeOperation((req, userId) => service.write(req.body, userId, true)),
        GetVahanRegistrationTypeList: handle(() => service.listRegistrationTypes(), false),
        GetVahanDeviceList: handle((filters) => service.listStock(filters)),
        GetUserDeviceInventory: handle((filters) => service.listInventory(filters, false)),
        GetUserDeviceInventoryAll: handle((filters) => service.listInventory(filters, true)),
        GetVahanDeviceSimStatusList: handle((filters) => service.listSimStatus(filters, false)),
        GetVahanDeviceSimStatusListV2: handle((filters) => service.listSimStatus(filters, true)),
    };
}
