import ResponseService from "../../utils/httpService.js";
import * as svc from "../../services/supportReportService/lookupService.js";

const dd = svc.portalCommonDropdowns;

const handle = (fn) => async (req, res) => {
  try {
    return ResponseService.success(res, "Success", await fn(req));
  } catch (err) {
    return ResponseService.error(res, err.message);
  }
};

export const GetComplaintDDList = handle(() => dd.getComplaintDDList());
export const GetRefTypeDDList = handle(() => dd.getRefTypeDDList());
export const GetPriorityDDList = handle(() => dd.getPriorityDDList());
export const GetSimTypeList = handle(() => dd.getSimTypeList());
export const GetDeviceMakeList = handle(() => dd.getDeviceMakeList());
export const GetDeviceModelListBymakeId = handle((req) => dd.getDeviceModelListByMakeId(req.params.makeId));
