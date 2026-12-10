import express from "express";
import inventoryPortalRoutes from "./routes/inventoryPortalRoutes.js";
import cors from "cors";
import { devicePaths, nativeDeviceRoutes } from "./routes/deviceRoutes.js";
import "./config/load-env.js";
import { connectDB } from "./config/db.config.js";
import swaggerUi from "swagger-ui-express";
import { swaggerSpec } from "./config/swagger.config.js";
import companyRouter from "./routes/companyRoutes.js";
import domainRouter from "./routes/domainRoutes.js";
import moduleRouter from "./routes/moduleRoutes.js";
import menuRouter from "./routes/menuRoutes.js";
import roleRouter from "./routes/roleRoutes.js";
import userRouter from "./routes/userRoutes.js";
import parentUserRouter from "./routes/parentUserRoutes.js";
import roleMenuRouter from "./routes/roleMenuRoutes.js";
import logRouter from "./routes/logRoutes.js";
import "./models/index.js"; 
import authRouter from "./routes/authRoutes.js";
import commonRouter from "./routes/commonRoutes.js";
import dashboardRouter from "./routes/paymentRoutes.js";
import rolePermissionRouter from "./routes/roleMenuRoutes.js";
import userPermissionRouter from "./routes/userPermissionRouter.js";
import modulePlanRouter from "./routes/modulePlanRouter.js";
import paymentRouter from "./routes/paymentOrderRouter.js";
import reportsRoutes from "./routes/reportsRoutes.js";
import reportMasterRoutes from "./routes/reportsMasterRoutes.js";

const app = express();

app.use(cors());
const deviceConfig = {
    connectionString: process.env.VAHAN_DEVICE_SQL_CONNECTION_STRING ?? process.env.ConnectionStrings__SqlCon,
    jwtKey: process.env.VAHAN_DEVICE_JWT_KEY,
    issuer: process.env.VAHAN_DEVICE_JWT_ISSUER,
    audience: process.env.VAHAN_DEVICE_JWT_AUDIENCE,
};
const deviceEnabled = Object.values(deviceConfig).every(Boolean);
if (deviceEnabled) {
    app.use("/api/Device", nativeDeviceRoutes(deviceConfig));
}
app.use(express.json());

const apiDocumentation = deviceEnabled ? {
    ...swaggerSpec,
    tags: [{ name: "Device", description: "VahanGPS device and inventory reads" }, ...(swaggerSpec.tags ?? [])],
    paths: { ...devicePaths, ...swaggerSpec.paths },
    components: {
        ...swaggerSpec.components,
        securitySchemes: {
            ...swaggerSpec.components?.securitySchemes,
            deviceBearer: { type: "http", scheme: "bearer", bearerFormat: "JWT" },
        },
    },
} : swaggerSpec;
app.get("/api-docs/openapi.json", (_req, res) => res.json(apiDocumentation));
app.use("/api-docs", swaggerUi.serve, swaggerUi.setup(null, { swaggerOptions: { url: "./openapi.json" } }));

app.get("/", (req, res) => res.send("Api is working"));
app.use('/api/company', companyRouter);
app.use('/api/domain', domainRouter);
app.use("/api/module", moduleRouter);
app.use("/api/menu", menuRouter);
app.use("/api/role", roleRouter);
app.use("/api/user", userRouter);
app.use("/api/parent-user", parentUserRouter);
app.use("/api/role-menu", roleMenuRouter);
app.use("/api/role-permission", rolePermissionRouter);
app.use("/api/log", logRouter);
app.use("/api/auth", authRouter);
app.use("/api/inventory", inventoryPortalRoutes);
app.use("/api/common", commonRouter);
app.use('/api/dashboard', dashboardRouter);
app.use('/api/user-permission', userPermissionRouter);
app.use('/api/module-plan', modulePlanRouter);
app.use('/api/payment', paymentRouter);
app.use('/api/report', reportsRoutes);
app.use('/api/reportMaster',reportMasterRoutes )


const PORT = process.env.PORT || 4000;

connectDB()
    .then(() => {
        app.listen(PORT, () => console.log(`Api is listening on http://localhost:${PORT}`));
    })
    .catch((err) => {
        console.error("❌ DB Error:", err.message);
        process.exit(1);
    });