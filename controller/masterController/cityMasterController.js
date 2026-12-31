import ResponseService from "../../utils/httpService.js";
import { readPaging } from "../../utils/listPaging.js";
import { respond } from "../../utils/portalHelpers.js";
import * as svc from "../../services/masterService/cityMasterService.js";

/** Fetches districts/cities filtered by state or criteria. */
export const CityList = async (req, res) => {
  try {
    const data = await svc.getCityList(req.body, readPaging(req.body));
    return ResponseService.success(res, "Cities fetched successfully", data);
  } catch (err) {
    return ResponseService.error(res, err.message);
  }
};

/** Creates a city/district master record. */
export const AddCityData = async (req, res) => {
  try {
    return respond(res, await svc.addCity(req.body));
  } catch (err) {
    return ResponseService.error(res, err.message);
  }
};

/** Updates a city/district master record. */
export const UpdateCityData = async (req, res) => {
  try {
    return respond(res, await svc.updateCity(req.body));
  } catch (err) {
    return ResponseService.error(res, err.message);
  }
};
