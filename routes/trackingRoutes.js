import express from "express";
import Auth from "../middleware/auth.js";
import {
    getHistoryPlayback,
    getLiveAlerts,
    getLiveVehicles,
    getLiveVehicleSummary,
} from "../controller/trackingController.js";

const trackingRoutes = express.Router();

trackingRoutes.get("/vehicles", Auth, getLiveVehicles);
trackingRoutes.get("/vehicle/:deviceId/summary", Auth, getLiveVehicleSummary);
trackingRoutes.get("/alerts", Auth, getLiveAlerts);
trackingRoutes.post("/history", Auth, getHistoryPlayback);

export default trackingRoutes;
