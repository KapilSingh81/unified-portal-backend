import express from "express";
import cors from "cors";
import "dotenv/config";
import { connectDB } from "./config/db.config.js";
import swaggerUi from "swagger-ui-express";
import { swaggerSpec } from "./config/swagger.config.js";
import companyRouter from "./routes/companyRoutes.js";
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
import profileRouter from "./routes/profileRoutes.js";
import moduleAccessRouter from "./routes/moduleAccessRoutes.js";
import paymentRouter from "./routes/paymentOrderRouter.js";
import reportsRoutes from "./routes/reportsRoutes.js";
import reportMasterRoutes from "./routes/reportsMasterRoutes.js";
import trackingRoutes from "./routes/trackingRoutes.js";
import notificationRouter from "./routes/notificationRoutes.js";
import alertSettingRouter from "./routes/alertSettingRoutes.js";
import portalRouter from "./routes/portalRoutes.js";
import { MyMenus } from "./controller/portelMenuContoller.js";
import Auth from "./middleware/auth.js";
import pagingParams from "./middleware/pagingParams.js";
import { startLiveDataPoller } from "./services/trackingService/liveDataService.js";
import { startAlertNotifier } from "./services/alertService/alertNotifier.js";

const app = express();

// Fitment sends up to 5 base64 JPEGs (3 MB each); the 100 KB default rejects them with 413.
app.use(express.json({ limit: "25mb" }));
app.use(pagingParams);
app.use(cors());
// Swagger search box: filters by path, method, summary or tag. Browser Ctrl+F cannot match a full
// path because Swagger UI puts an invisible zero-width space before every "/" it displays.
const swaggerSearch = () => ({
    fn: {
        opsFilter: (taggedOps, phrase) => {
            const q = String(phrase || "").trim().toLowerCase();
            if (!q) return taggedOps;
            return taggedOps
                .map((tagObj, tag) => {
                    if (String(tag).toLowerCase().includes(q)) return tagObj;
                    const ops = tagObj.get("operations").filter((op) =>
                        [op.get("path"), op.get("method"), op.getIn(["operation", "summary"])]
                            .join(" ").toLowerCase().includes(q));
                    return ops.size ? tagObj.set("operations", ops) : null;
                })
                .filter((tagObj) => tagObj !== null);
        },
    },
});
app.use("/api-docs", swaggerUi.serve, swaggerUi.setup(swaggerSpec, {
    swaggerOptions: { filter: true, plugins: [swaggerSearch], docExpansion: "list" },
}));

app.get("/", (req, res) => res.send("Api is working"));
app.use('/api/company', companyRouter);
app.use("/api/module", moduleRouter);
app.use("/api/menu", menuRouter);
app.use("/api/role", roleRouter);
app.use("/api/user", userRouter);
app.use("/api/parent-user", parentUserRouter);
app.use("/api/role-menu", roleMenuRouter);
app.use("/api/role-permission", rolePermissionRouter);
app.use("/api/log", logRouter);
app.use("/api/auth", authRouter);
app.use("/api/common", commonRouter);
app.use('/api/dashboard', dashboardRouter);
app.use('/api/user-permission', userPermissionRouter);
app.use('/api/module-plan', modulePlanRouter);
app.use('/api/profile', profileRouter);
app.use('/api/module-access', moduleAccessRouter);
app.use('/api/payment', paymentRouter);
app.use('/api/report', reportsRoutes);
app.use('/api/reportMaster',reportMasterRoutes )
app.use('/api/tracking', trackingRoutes);
app.use('/api/notification', notificationRouter);
app.use('/api/alert-settings', alertSettingRouter);
/**
 * @swagger
 * /api/my-menus:
 *   get:
 *     summary: Get permitted menus for the logged-in user (portal root alias)
 *     tags: [Menu]
 *     security:
 *       - bearerAuth: []
 *     parameters:
 *       - in: query
 *         name: module_id
 *         required: false
 *         schema:
 *           type: string
 *           format: uuid
 *     responses:
 *       200:
 *         description: Permitted menu tree
 *       400:
 *         description: Valid module id is required
 *       403:
 *         description: Payment required to use this module
 *       404:
 *         description: Role or module not found
 */
app.get('/api/my-menus', Auth, MyMenus);
app.use('/api', portalRouter);
app.use('/Uploads', express.static('uploads'));


const PORT = process.env.PORT || 4000;

connectDB()
    .then(() => {
        app.listen(PORT, () => console.log(`Api is listening on http://localhost:${PORT}`));
        startLiveDataPoller();
        startAlertNotifier();
    })
    .catch((err) => {
        console.error("❌ DB Error:", err.message);
        process.exit(1);
    });