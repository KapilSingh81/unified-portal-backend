import { Router } from "express";

/* Master Routes */
import stateMasterRoutes from "./masterRoutes/stateMasterRoutes.js";
import cityMasterRoutes from "./masterRoutes/cityMasterRoutes.js";
import rtoMasterRoutes from "./masterRoutes/rtoMasterRoutes.js";
import gstMasterRoutes from "./masterRoutes/gstMasterRoutes.js";
import authorityMasterRoutes from "./masterRoutes/authorityMasterRoutes.js";
import authorityPlanMasterRoutes from "./masterRoutes/authorityPlanMasterRoutes.js";
import backendMasterRoutes from "./masterRoutes/backendMasterRoutes.js";
import productMasterRoutes from "./masterRoutes/productMasterRoutes.js";
import serviceMasterRoutes from "./masterRoutes/serviceMasterRoutes.js";
import deviceCategoryMasterRoutes from "./masterRoutes/deviceCategoryMasterRoutes.js";
import deviceSubCategoryMasterRoutes from "./masterRoutes/deviceSubCategoryMasterRoutes.js";
import driverMasterRoutes from "./masterRoutes/driverMasterRoutes.js";
import deviceMakeMasterRoutes from "./masterRoutes/deviceMakeMasterRoutes.js";
import deviceMakeModelMasterRoutes from "./masterRoutes/deviceMakeModelMasterRoutes.js";
import simProfileMasterRoutes from "./masterRoutes/simProfileMasterRoutes.js";
import vehicleMasterRoutes from "./masterRoutes/vehicleMasterRoutes.js";
import routeLocationRoutes from "./masterRoutes/routeLocationRoutes.js";
import routeGeoFenceRoutes from "./masterRoutes/routeGeoFenceRoutes.js";
import routeMasterRoutes from "./masterRoutes/routeMasterRoutes.js";
import routeFencingRoutes from "./masterRoutes/routeFencingRoutes.js";
import routeStopTypeRoutes from "./masterRoutes/routeStopTypeRoutes.js";

/* Plan Routes */
import planCategoryRoutes from "./planRoutes/planCategoryRoutes.js";
import planSubCategoryRoutes from "./planRoutes/planSubCategoryRoutes.js";
import devicePlanRoutes from "./planRoutes/devicePlanRoutes.js";
import customerPlanRoutes from "./planRoutes/customerPlanRoutes.js";
import customerServiceAccessRoutes from "./planRoutes/customerServiceAccessRoutes.js";

/* Sales Order Routes (Archive) */
import salesOrderRoutes from "./accountRoutes/salesOrderRoutes.js";

/* Account Routes */
import accountRoutes from "./accountRoutes/accountRoutes.js";

/* Device & Inventory Routes */
import deviceMasterRoutes from "./deviceRoutes/deviceMasterRoutes.js";
import deviceActivationRoutes from "./deviceRoutes/deviceActivationRoutes.js";
import deviceDataRoutes from "./deviceRoutes/deviceDataRoutes.js";
import customerDeviceRoutes from "./deviceRoutes/customerDeviceRoutes.js";
import fitmentRoutes from "./fitmentRoutes/fitmentRoutes.js";
import inventoryRoutes from "./deviceRoutes/inventoryRoutes.js";

/* SIM Routes */
import taisysBulkRoutes from "./simRoutes/taisysBulkRoutes.js";
import sensoriseRoutes from "./simRoutes/sensoriseRoutes.js";
import simDashboardRoutes from "./simRoutes/simDashboardRoutes.js";

/* Order Routes (Archive) */
import orderRequestRoutes from "./orderBillingRoutes/orderRequestRoutes.js";

/* Report & Lookup Routes */
import activationReportRoutes from "./supportReportRoutes/activationReportRoutes.js";
import lookupRoutes from "./supportReportRoutes/lookupRoutes.js";

const portalRouter = Router();

/* Masters */
portalRouter.use("/State", stateMasterRoutes);
portalRouter.use("/City", cityMasterRoutes);
portalRouter.use("/RTO", rtoMasterRoutes);
portalRouter.use("/GST", gstMasterRoutes);
portalRouter.use("/Authority", authorityMasterRoutes);
portalRouter.use("/AuthorityPlan", authorityPlanMasterRoutes);
portalRouter.use("/Backend", backendMasterRoutes);
portalRouter.use("/Product", productMasterRoutes);
portalRouter.use("/Service", serviceMasterRoutes);
portalRouter.use("/DeviceCategory", deviceCategoryMasterRoutes);
portalRouter.use("/DeviceSubCategory", deviceSubCategoryMasterRoutes);
portalRouter.use("/DriverMaster", driverMasterRoutes);
portalRouter.use("/DeviceMakeMaster", deviceMakeMasterRoutes);
portalRouter.use("/DeviceMakeModel", deviceMakeModelMasterRoutes);
portalRouter.use("/MasterSimProfile", simProfileMasterRoutes);
portalRouter.use("/VehicleMaster", vehicleMasterRoutes);

/* Registration > Route masters */
portalRouter.use("/RouteLocation", routeLocationRoutes);
portalRouter.use("/RouteGeoFence", routeGeoFenceRoutes);
portalRouter.use("/RouteMaster", routeMasterRoutes);
portalRouter.use("/RouteFencing", routeFencingRoutes);
portalRouter.use("/RouteStopType", routeStopTypeRoutes);

/* Plans */
portalRouter.use("/DevicePlan", planCategoryRoutes);
portalRouter.use("/DevicePlanSubCategory", planSubCategoryRoutes);
portalRouter.use("/DevicePlanUpload", devicePlanRoutes);
portalRouter.use("/CustomerPlan", customerPlanRoutes);
portalRouter.use("/CustomerService", customerServiceAccessRoutes);

/* Sales Orders (Archive) */
portalRouter.use("/SalesOrder", salesOrderRoutes);

/* Account: points, UPI payments, device requests */
portalRouter.use("/Account", accountRoutes);

/* Devices & Inventory */
portalRouter.use("/Device", deviceMasterRoutes);
portalRouter.use("/Device", deviceActivationRoutes);
portalRouter.use("/DeviceData", deviceDataRoutes);
portalRouter.use("/Customer", customerDeviceRoutes);
portalRouter.use("/Inventory", inventoryRoutes);
portalRouter.use("/Fitment", fitmentRoutes);

/* SIM Management */
portalRouter.use("/TaisysBulk", taisysBulkRoutes);
portalRouter.use("/Sensorise", sensoriseRoutes);
portalRouter.use("/SimDashboard", simDashboardRoutes);

/* Orders (Archive) */
portalRouter.use("/Request", orderRequestRoutes);

/* Reports & Lookups */
portalRouter.use(activationReportRoutes);
portalRouter.use(lookupRoutes);

export default portalRouter;
