import { QueryTypes } from "sequelize";
import { sequelize } from "../../config/db.config.js";
import { appendPortalLog } from "../../utils/portalHelpers.js";

/**
 * The communication server has its own database and feeds live tracking. A device must be in both databases, so these
 * functions write there first and then run `save` for ours. When either side fails, nothing new stays on either side.
 */
const baseUrl = () => (process.env.COMMUNICATION_API_URL || "http://89.116.34.155:9000").replace(/\/+$/, "");
const TIMEOUT_MS = 15000;
const BULK_MAX = 1000; // limit of POST /devices/bulk
const NOT_SAVED = "Nothing was saved, please try again.";

async function call(method, path, body) {
  let res;
  try {
    res = await fetch(baseUrl() + path, {
      method,
      ...(body ? { headers: { "Content-Type": "application/json" }, body: JSON.stringify(body) } : {}),
      signal: AbortSignal.timeout(TIMEOUT_MS),
    });
  } catch (error) {
    appendPortalLog("communication", `${method} ${path} | ${error.message}`);
    throw new Error(`Communication server is not reachable. ${NOT_SAVED}`);
  }
  const data = await res.json().catch(() => null);
  if (res.status === 404 && method !== "POST") return null;
  if (!res.ok || !data) {
    const detail = Array.isArray(data?.detail) ? data.detail.map((d) => d?.msg).filter(Boolean).join(", ") : data?.detail;
    appendPortalLog("communication", `${method} ${path} | http ${res.status} | ${detail ?? ""}`);
    throw new Error(`Communication server error: ${detail || `HTTP ${res.status}`}. ${NOT_SAVED}`);
  }
  return data;
}

/** Undo steps never hide the first error; a failed one is only logged. */
async function undo(steps) {
  for (const step of steps) await step().catch((error) => appendPortalLog("communication", `undo failed | ${error.message}`));
}

/** Runs `save`; when it throws or answers with an error status, runs the undo steps. */
async function saveOrUndo(save, steps) {
  try {
    const result = await save();
    if (result?.status >= 400) await undo(steps);
    return result;
  } catch (error) {
    await undo(steps);
    throw error;
  }
}

/** Device name for the communication server, which picks the protocol from it: model, "make model" or product name. */
export async function communicationDeviceName({ modelId = null, productId = null }) {
  const [row] = await sequelize.query(
    `SELECT (SELECT device_model_name FROM master_device_make_model WHERE pk_device_model_id = :modelId) AS model,
            (SELECT mk.device_make_name FROM master_device_make_model mo JOIN master_device_make mk ON mk.pk_device_make_id = mo.fk_device_make_id
              WHERE mo.pk_device_model_id = :modelId) AS make,
            (SELECT device_subcategory_name FROM store_device_subcategory WHERE pk_device_subcategory_id = :productId) AS product`,
    { replacements: { modelId, productId }, type: QueryTypes.SELECT }
  );
  const names = [row.model, row.model && row.make && `${row.make} ${row.model}`, row.product].filter(Boolean).map((name) => name.trim().slice(0, 100));
  for (const name of names) {
    const found = await call("GET", `/devices/resolve-protocol?device_name=${encodeURIComponent(name)}`);
    if (found?.protocol) return name;
  }
  throw new Error(`Communication server does not know the device model "${names[0] ?? "-"}". Its name must contain a supported type, e.g. AIS140 or GT06. Nothing was saved.`);
}

/** devices: [{ imei, device_name, sim_no, vehicle_no }]. An IMEI that is already there is left as it is. */
export async function withCommunicationDevices(devices, save) {
  const created = [];
  const steps = [() => Promise.all(created.map((imei) => call("DELETE", `/devices/${encodeURIComponent(imei)}`)))];
  return saveOrUndo(async () => {
    for (let i = 0; i < devices.length; i += BULK_MAX) {
      const { results = [] } = await call("POST", "/devices/bulk", { devices: devices.slice(i, i + BULK_MAX), all_or_nothing: false });
      created.push(...results.filter((row) => row.status === "created").map((row) => row.imei));
      const failed = results.find((row) => !["created", "exists"].includes(row.status));
      if (failed) throw new Error(`Communication server refused IMEI ${failed.imei}: ${failed.error || failed.status}. Nothing was saved.`);
      if (results.length !== Math.min(BULK_MAX, devices.length - i)) throw new Error(`Communication server gave an incomplete answer. ${NOT_SAVED}`);
    }
    return save();
  }, steps);
}

/** Puts the vehicle number on the fitted device, or takes it off when vehicleNo is null. A device missing there is created with it. */
export async function withCommunicationVehicle(device, vehicleNo, save) {
  const path = `/devices/${encodeURIComponent(device.imei)}`;
  const current = await call("GET", path);
  if (!current && !vehicleNo) return save();
  if (!current) {
    const device_name = await communicationDeviceName({ modelId: device.fk_device_model_id, productId: device.fk_device_type_id });
    return withCommunicationDevices([{ imei: device.imei, device_name, sim_no: device.iccid?.slice(0, 20) || null, vehicle_no: vehicleNo }], save);
  }
  if ((current.vehicle_no || null) === vehicleNo) return save();
  const put = async (vehicle_no) => {
    const { device_name, driver_name, protocol_id, sim_no } = current;
    if (!(await call("PUT", path, { device_name, driver_name, protocol_id, sim_no, vehicle_no }))) {
      throw new Error(`Device ${device.imei} was not found on the communication server. ${NOT_SAVED}`);
    }
  };
  return saveOrUndo(async () => {
    await put(vehicleNo ?? ""); // "" clears a field there, null leaves it
    if (!vehicleNo && (await call("GET", path))?.vehicle_no) {
      throw new Error("Communication server did not remove the vehicle number. Nothing was deleted.");
    }
    return save();
  }, [() => put(current.vehicle_no ?? "")]);
}
