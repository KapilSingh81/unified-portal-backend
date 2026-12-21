import { Op } from "sequelize";
import { allowedCustomer } from "./vehicleMasterService.js";

/* Shared helpers for the Route (Registration) masters: location, geo-fence, route, route fencing. */

export const clean = (v) => (v === undefined || v === null ? "" : String(v).trim());
export const orNull = (v) => clean(v) || null;
export const toBool = (v, def = true) =>
  v === undefined || v === null || v === "" ? def : v === true || v === 1 || v === "1" || v === "true";

/** Positive 32-bit integer or null. */
export const toId = (v) => {
  const n = Number(v);
  return Number.isSafeInteger(n) && n > 0 && n <= 2147483647 ? n : null;
};

export const isLat = (v) => typeof v === "number" && Number.isFinite(v) && v >= -90 && v <= 90;
export const isLon = (v) => typeof v === "number" && Number.isFinite(v) && v >= -180 && v <= 180;

/**
 * Parses the map string used by the old SkyITMS screens: "lat lon,lat lon,..."
 * (also accepts "lat,lon;lat,lon" pairs or an array of {lat, lon} / [lat, lon]).
 * Returns array of [lat, lon] or null if any point is invalid.
 */
export const parsePoints = (raw) => {
  let pairs;
  if (Array.isArray(raw)) {
    pairs = raw.map((p) => (Array.isArray(p) ? p : [p?.lat ?? p?.latitude, p?.lon ?? p?.lng ?? p?.longitude]));
  } else {
    const s = clean(raw);
    if (!s) return null;
    pairs = s.includes(";")
      ? s.split(";").map((p) => p.split(","))
      : s.split(",").map((p) => p.trim().split(/\s+/));
  }
  const points = [];
  for (const pair of pairs) {
    if (!pair || pair.length !== 2) return null;
    const lat = Number(pair[0]);
    const lon = Number(pair[1]);
    if (!isLat(lat) || !isLon(lon)) return null;
    points.push([lat, lon]);
  }
  return points;
};

/** Serialises points back to the "lat lon,lat lon" format the UI draws. */
export const pointsToText = (points) => points.map(([lat, lon]) => `${lat} ${lon}`).join(",");

/** Closes a polygon ring (first point repeated at the end) if it is open. */
export const closeRing = (points) => {
  const [first] = points;
  const last = points[points.length - 1];
  return first[0] === last[0] && first[1] === last[1] ? points : [...points, first];
};

/** Average of the polygon vertices (ring end excluded). */
export const centroid = (ring) => {
  const pts = ring.length > 1 && ring[0][0] === ring.at(-1)[0] && ring[0][1] === ring.at(-1)[1] ? ring.slice(0, -1) : ring;
  const lat = pts.reduce((s, p) => s + p[0], 0) / pts.length;
  const lon = pts.reduce((s, p) => s + p[1], 0) / pts.length;
  return [Number(lat.toFixed(7)), Number(lon.toFixed(7))];
};

/** Haversine distance in km. */
export const distanceKm = ([lat1, lon1], [lat2, lon2]) => {
  const rad = (d) => (d * Math.PI) / 180;
  const a =
    Math.sin(rad(lat2 - lat1) / 2) ** 2 +
    Math.cos(rad(lat1)) * Math.cos(rad(lat2)) * Math.sin(rad(lon2 - lon1) / 2) ** 2;
  return 6371 * 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
};

/** LIKE pattern with SQL Server wildcards escaped. */
export const likePattern = (text) => "%" + clean(text).slice(0, 120).replace(/[%_\[]/g, (c) => "[" + c + "]") + "%";

/** pageNumber / pageSize used by the other masters (25 / 50 / 100, max 1000). */
export const paging = (query = {}) => {
  const page = Math.min(1000000, Math.max(1, parseInt(query.pageNumber, 10) || 1));
  const limit = Math.max(1, Math.min(1000, parseInt(query.pageSize, 10) || 25));
  return { page, limit, offset: (page - 1) * limit };
};

/** Resolves the customer (portal user) the request works on; same rule as Vehicle Master. */
export const resolveCustomer = (actor, userId) => allowedCustomer(actor, userId);

/** Base where-clause for a customer's live rows. */
export const customerWhere = (actor, customerId) => ({
  company_id: actor.companyId,
  user_id: customerId,
  is_deleted: false,
});

export const auditCreate = (actor, customerId) => ({
  company_id: actor.companyId,
  user_id: customerId,
  CreatedBy: actor.userId,
  CreatedDate: new Date(),
});
export const auditUpdate = (actor) => ({ UpdatedBy: actor.userId, UpdatedDate: new Date() });
export const auditDelete = (actor) => ({
  is_deleted: true,
  is_active: false,
  DeletedBy: actor.userId,
  DeletedDate: new Date(),
});

export const notDeletedExcept = (pkName, id) => (id ? { [pkName]: { [Op.ne]: id } } : {});

export const NO_CUSTOMER = { status: 400, message: "Please select Customer first" };
