import { QueryTypes } from "sequelize";
import { sequelize } from "../config/db.config.js";
import ResponseService from "../utils/httpService.js";
import { getLiveChanges, getLiveData, onLiveTick } from "../services/trackingService/liveDataService.js";

const STATUS_KEYS = ["running", "idle", "stop", "inactive", "nodata"];
const norm = (id) => String(id).toLowerCase();

/**
 * Logged-in user + every user below them (user_master.parentId tree).
 * Guards against self-parent rows (id = parentId) and cycles.
 */
const loadUserTree = async (rootId) => {
    const rows = await sequelize.query(
        `WITH tree AS (
            SELECT id, parentId, user_name, first_name, last_name, 0 AS lvl
            FROM user_master
            WHERE id = :rootId AND is_deleted = 0
            UNION ALL
            SELECT u.id, u.parentId, u.user_name, u.first_name, u.last_name, t.lvl + 1
            FROM user_master u
            INNER JOIN tree t ON u.parentId = t.id
            WHERE u.is_deleted = 0 AND u.id <> u.parentId AND u.id <> :rootId AND t.lvl < 50
        )
        SELECT id, parentId, user_name, first_name, last_name, lvl
        FROM tree
        ORDER BY lvl, user_name
        OPTION (MAXRECURSION 100)`,
        { replacements: { rootId }, type: QueryTypes.SELECT }
    );

    const users = new Map(); // first (lowest level) occurrence wins -> breaks cycles
    for (const r of rows) {
        const id = norm(r.id);
        if (users.has(id)) continue;
        users.set(id, {
            id,
            parentId: r.parentId && r.lvl > 0 ? norm(r.parentId) : null,
            user_name: r.user_name || null,
            name: [r.first_name, r.last_name].filter(Boolean).join(" ") || r.user_name || null,
        });
    }

    const children = new Map();
    for (const u of users.values()) {
        if (!u.parentId) continue;
        if (!children.has(u.parentId)) children.set(u.parentId, []);
        children.get(u.parentId).push(u);
    }
    return { users, children };
};

const countStatuses = (vehicles) => {
    const counts = Object.fromEntries(STATUS_KEYS.map((k) => [k, 0]));
    for (const v of vehicles) counts[v.ActivityStatus] = (counts[v.ActivityStatus] || 0) + 1;
    return counts;
};

const userInfo = (u) => ({ user_id: u.id, user_name: u.user_name, name: u.name });

/**
 * Works out which user's vehicles the request may see.
 * Returns { selected } or { status, message } when access is denied.
 */
const resolveSelectedUser = async (req) => {
    const loggedInId = norm(req.userId);
    const { users } = await loadUserTree(req.userId);
    if (!users.has(loggedInId)) return { status: 403, message: "Access denied" };

    const selectedId = req.query.userId ? norm(req.query.userId) : loggedInId;
    const selected = users.get(selectedId);
    if (!selected) return { status: 403, message: "This user is not under your account" };
    return { selected };
};

/** Same JSON for the GET API and the stream */
const buildLivePayload = async (selected) => {
    const live = await getLiveData({ userIds: [selected.id] });
    return {
        updated_at: live.updated_at,
        interval_seconds: live.interval_seconds,
        selected_user: userInfo(selected),
        vehicle_count: live.devices.length,
        status_counts: countStatuses(live.devices),
        vehicles: live.devices,
    };
};

/**
 * GET /api/tracking/live
 *
 * Live tracking for the logged-in user (data refreshed by the backend every 5s).
 *
 *   (no userId)        -> the logged-in user's own vehicles
 *   ?userId=<sub user> -> that sub-user's vehicles (must be below the logged-in user, else 403)
 *
 * Any role (admin included) always sees its own assigned vehicles, even with no sub-users.
 */
export const getLiveDataApi = async (req, res) => {
    try {
        const scope = await resolveSelectedUser(req);
        if (!scope.selected) return ResponseService.forbidden(res, scope.message);
        return ResponseService.success(res, "Success", await buildLivePayload(scope.selected));
    } catch (err) {
        console.error("getLiveDataApi error:", err);
        return ResponseService.error(res, err.message);
    }
};

const HEARTBEAT_MS = 25000;

/**
 * GET /api/tracking/live/stream  (Server-Sent Events)
 *
 * Same data and same ?userId rule as GET /api/tracking/live, but the connection stays open:
 * the list is sent once on connect and again after every backend refresh (every 5s),
 * so the frontend needs no polling.
 *
 *   ?changes=1 -> for long lists: the first event has every vehicle (full: true), later ones only what changed,
 *                 with only the fields the screen shows. An event without changes is not sent.
 *                 data: { full, updated_at, interval_seconds, vehicles, removed: [device ids] }; apply removed first
 *
 *   event: live   data: { updated_at, interval_seconds, selected_user, vehicle_count, status_counts, vehicles }
 */
export const streamLiveDataApi = async (req, res) => {
    let unsubscribe = () => {};
    let heartbeat = null;
    const cleanup = () => {
        clearInterval(heartbeat);
        unsubscribe();
    };

    try {
        const scope = await resolveSelectedUser(req);
        if (!scope.selected) return ResponseService.forbidden(res, scope.message);

        res.writeHead(200, {
            "Content-Type": "text/event-stream",
            "Cache-Control": "no-cache, no-transform",
            Connection: "keep-alive",
            "X-Accel-Buffering": "no", // tell nginx not to buffer the stream
        });
        res.flushHeaders?.();

        const changesOnly = req.query.changes === "1";
        let since = null;
        let sending = false;
        const push = async () => {
            if (res.destroyed || res.writableEnded) return cleanup(); // client already gone
            if (sending || res.writableNeedDrain) return; // slow client: the next refresh brings it up to date
            sending = true;
            try {
                if (changesOnly) {
                    const { full, version, updated_at, interval_seconds, rows, removed } = await getLiveChanges({ userIds: [scope.selected.id], since });
                    if (res.writableEnded) return;
                    since = version;
                    if (!full && !rows.length && !removed.length) return;
                    const head = JSON.stringify({ full, updated_at, interval_seconds, removed }).slice(0, -1);
                    res.write(`event: live\ndata: ${head},"vehicles":[${rows.join(",")}]}\n\n`);
                    return;
                }
                const payload = await buildLivePayload(scope.selected);
                if (!res.writableEnded) res.write(`event: live\ndata: ${JSON.stringify(payload)}\n\n`);
            } catch (err) {
                console.error("streamLiveDataApi push error:", err.message);
            } finally {
                sending = false;
            }
        };

        req.on("close", cleanup);
        unsubscribe = onLiveTick(push);
        heartbeat = setInterval(() => !res.writableEnded && res.write(": ping\n\n"), HEARTBEAT_MS);
        await push(); // first list right away
    } catch (err) {
        cleanup();
        console.error("streamLiveDataApi error:", err);
        if (!res.headersSent) return ResponseService.error(res, err.message);
        res.end();
    }
};
