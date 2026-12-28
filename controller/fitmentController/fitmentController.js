import XLSX from "xlsx";
import ResponseService from "../../utils/httpService.js";
import { respond } from "../../utils/portalHelpers.js";
import * as service from "../../services/fitmentService/fitmentService.js";

const handle = (action) => async (req, res) => {
  try {
    return respond(res, await action(req.body ?? {}, req.actor));
  } catch (error) {
    return ResponseService.error(res, error.message);
  }
};

export const ListFitments = handle(async (body, actor) => ({ status: 200, data: await service.list(body, actor), message: "Fitment records fetched" }));
export const LookupDevice = handle(service.lookup);
export const GetCertificateInfo = handle(service.certificateInfo);
export const SaveFitment = handle(service.save);
export const changeFitment = (action) => handle((body, actor) => service.change(action, body, actor));

export const ExportFitments = async (req, res) => {
  try {
    const { Records } = await service.list(req.body ?? {}, req.actor, { exportAll: true });
    const columns = ["ArValue","imei","iccid","vehicle_no","permit_holder_name","RTOName","ArsStatus","invoice_no","validity_till","validity_days"];
    const sheet = XLSX.utils.aoa_to_sheet([["AR Number","IMEI","ICCID","Vehicle","Customer","RTO","Status","Invoice","Valid Till","Validity (Days)"], ...Records.map(row => columns.map(key => row[key]))]);
    const book = XLSX.utils.book_new();
    XLSX.utils.book_append_sheet(book, sheet, "Fitment");
    return res.attachment("fitment.xlsx").send(XLSX.write(book, { type: "buffer", bookType: "xlsx" }));
  } catch (error) {
    return ResponseService.error(res, error.message);
  }
};