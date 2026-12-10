export function parseDeviceUploadOptions(input = {}) {
  if (!input || typeof input !== "object") return null;
  const options = {
    fk_device_type_id: Number(input.fk_device_type_id),
    fk_device_make_id: Number(input.fk_make_id),
    fk_device_model_id: Number(input.fk_model_id),
    fk_sim_type_id: Number(input.fk_sim_type_id),
    fk_backend_id: Number(input.backend_id),
  };
  return Object.values(options).every((value) => Number.isInteger(value) && value > 0 && value <= 2147483647)
    ? options : null;
}
