import jwt from "jsonwebtoken";
import { revokedTokenModel } from "../models/revokedTokenModel.js";
import { hashToken } from "../utils/permission.js";
import { deviceResponse } from "../models/deviceModels.js";

export function deviceAuth({ jwtKey, issuer, audience }) {
    const unauthorized = (res, message) =>
        res.set("WWW-Authenticate", "Bearer").status(401).json(deviceResponse(401, null, message));

    return async (req, res, next) => {
        const token = /^Bearer\s+(\S+)$/i.exec(req.get("authorization") ?? "")?.[1];
        if (!token) return unauthorized(res, "Unauthorized - Please login again");

        let claims;
        try {
            claims = jwt.verify(token, jwtKey, { algorithms: ["HS256"], issuer, audience });
            if (!claims || typeof claims.exp !== "number") throw new Error("Missing expiry");
        } catch (error) {
            return unauthorized(res, error.name === "TokenExpiredError"
                ? "Session expired - Please login again"
                : "Unauthorized - Invalid token");
        }

        try {
            const revoked = await revokedTokenModel.findOne({
                where: { token_hash: hashToken(token) },
                attributes: ["id"],
                raw: true,
            });
            if (revoked) return unauthorized(res, "Session expired - Please login again");

            req.userId = Number(claims.Id);
            req.roleId = claims.role_id;
            next();
        } catch (error) {
            console.error("Device token revocation check failed:", error.name);
            return res.status(500).json(deviceResponse(500, null, "Device authentication could not be completed"));
        }
    };
}
