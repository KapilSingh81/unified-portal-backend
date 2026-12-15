import { Router } from "express";

/* Master Routes */
import stateMasterRoutes from "./masterRoutes/stateMasterRoutes.js";
import cityMasterRoutes from "./masterRoutes/cityMasterRoutes.js";
import rtoMasterRoutes from "./masterRoutes/rtoMasterRoutes.js";
import gstMasterRoutes from "./masterRoutes/gstMasterRoutes.js";
import idProofMasterRoutes from "./masterRoutes/idProofMasterRoutes.js";
import authorityMasterRoutes from "./masterRoutes/authorityMasterRoutes.js";
import authorityPlanMasterRoutes from "./masterRoutes/authorityPlanMasterRoutes.js";
import backendMasterRoutes from "./masterRoutes/backendMasterRoutes.js";
import productMasterRoutes from "./masterRoutes/productMasterRoutes.js";
import serviceMasterRoutes from "./masterRoutes/serviceMasterRoutes.js";
import deviceCategoryMasterRoutes from "./masterRoutes/deviceCategoryMasterRoutes.js";
import deviceSubCategoryMasterRoutes from "./masterRoutes/deviceSubCategoryMasterRoutes.js";
import deviceMakeMasterRoutes from "./masterRoutes/deviceMakeMasterRoutes.js";
import deviceMakeModelMasterRoutes from "./masterRoutes/deviceMakeModelMasterRoutes.js";
import simProfileMasterRoutes from "./masterRoutes/simProfileMasterRoutes.js";
import branchMasterRoutes from "./masterRoutes/branchMasterRoutes.js";
import complaintMasterRoutes from "./masterRoutes/complaintMasterRoutes.js";

/* Plan Routes */
import planCategoryRoutes from "./planRoutes/planCategoryRoutes.js";
import planSubCategoryRoutes from "./planRoutes/planSubCategoryRoutes.js";
import devicePlanRoutes from "./planRoutes/devicePlanRoutes.js";
import customerPlanRoutes from "./planRoutes/customerPlanRoutes.js";
import customerServiceAccessRoutes from "./planRoutes/customerServiceAccessRoutes.js";

/* Account, Manager & Sales Order Routes */
import profileRoutes from "./accountRoutes/profileRoutes.js";
import managerRoutes from "./accountRoutes/managerRoutes.js";
import salesOrderRoutes from "./accountRoutes/salesOrderRoutes.js";

/* Device & Inventory Routes */
import deviceMasterRoutes from "./deviceRoutes/deviceMasterRoutes.js";
import deviceActivationRoutes from "./deviceRoutes/deviceActivationRoutes.js";
import deviceDataRoutes from "./deviceRoutes/deviceDataRoutes.js";
import customerDeviceRoutes from "./deviceRoutes/customerDeviceRoutes.js";
import fitmentRoutes from "./fitmentRoutes/fitmentRoutes.js";
import inventoryRoutes from "./deviceRoutes/inventoryRoutes.js";

/* SIM Routes */
import simRequestRoutes from "./simRoutes/simRequestRoutes.js";
import taisysBulkRoutes from "./simRoutes/taisysBulkRoutes.js";
import sensoriseRoutes from "./simRoutes/sensoriseRoutes.js";
import simWhitelistRoutes from "./simRoutes/simWhitelistRoutes.js";
import simUploadRoutes from "./simRoutes/simUploadRoutes.js";

/* Order & Billing Routes */
import orderRequestRoutes from "./orderBillingRoutes/orderRequestRoutes.js";
import deviceServiceRequestRoutes from "./orderBillingRoutes/deviceServiceRequestRoutes.js";
import billingRoutes from "./orderBillingRoutes/billingRoutes.js";
import walletRoutes from "./orderBillingRoutes/walletRoutes.js";
import customerPaymentRoutes from "./orderBillingRoutes/customerPaymentRoutes.js";
import shippingAddressRoutes from "./orderBillingRoutes/shippingAddressRoutes.js";

/* Support & Report Routes */
import userComplaintRoutes from "./supportReportRoutes/userComplaintRoutes.js";
import supportTeamRoutes from "./supportReportRoutes/supportTeamRoutes.js";
import activationReportRoutes from "./supportReportRoutes/activationReportRoutes.js";
import lookupRoutes from "./supportReportRoutes/lookupRoutes.js";

const portalRouter = Router();

/* Masters */
portalRouter.use("/State", stateMasterRoutes);
portalRouter.use("/City", cityMasterRoutes);
portalRouter.use("/RTO", rtoMasterRoutes);
portalRouter.use("/GST", gstMasterRoutes);
portalRouter.use("/IDProof", idProofMasterRoutes);
portalRouter.use("/Authority", authorityMasterRoutes);
portalRouter.use("/AuthorityPlan", authorityPlanMasterRoutes);
portalRouter.use("/Backend", backendMasterRoutes);
portalRouter.use("/Product", productMasterRoutes);
portalRouter.use("/Service", serviceMasterRoutes);
portalRouter.use("/DeviceCategory", deviceCategoryMasterRoutes);
portalRouter.use("/DeviceSubCategory", deviceSubCategoryMasterRoutes);
portalRouter.use("/DeviceMakeMaster", deviceMakeMasterRoutes);
portalRouter.use("/DeviceMakeModel", deviceMakeModelMasterRoutes);
portalRouter.use("/MasterSimProfile", simProfileMasterRoutes);
portalRouter.use("/branch", branchMasterRoutes);
portalRouter.use("/Compliant", complaintMasterRoutes);

/* Plans */
portalRouter.use("/DevicePlan", planCategoryRoutes);
portalRouter.use("/DevicePlanSubCategory", planSubCategoryRoutes);
portalRouter.use("/DevicePlanUpload", devicePlanRoutes);
portalRouter.use("/CustomerPlan", customerPlanRoutes);
portalRouter.use("/CustomerService", customerServiceAccessRoutes);

/* Account, Manager & Sales Orders */
portalRouter.use("/Account", profileRoutes);
portalRouter.use("/Manager", managerRoutes);
portalRouter.use("/SalesOrder", salesOrderRoutes);

/* Devices & Inventory */
portalRouter.use("/Device", deviceMasterRoutes);
portalRouter.use("/Device", deviceActivationRoutes);
portalRouter.use("/DeviceData", deviceDataRoutes);
portalRouter.use("/Customer", customerDeviceRoutes);
portalRouter.use("/Inventory", inventoryRoutes);
portalRouter.use("/Fitment", fitmentRoutes);

/* SIM Management */
portalRouter.use("/SRequest", simRequestRoutes);
portalRouter.use("/TaisysBulk", taisysBulkRoutes);
portalRouter.use("/Sensorise", sensoriseRoutes);
portalRouter.use("/Whitelist", simWhitelistRoutes);
portalRouter.use("/UploadSimData", simUploadRoutes);

/* Orders & Billing */
portalRouter.use("/Request", orderRequestRoutes);
portalRouter.use("/DeviceRequest", deviceServiceRequestRoutes);
portalRouter.use("/Billing", billingRoutes);
portalRouter.use("/Wallet", walletRoutes);
portalRouter.use(customerPaymentRoutes);
portalRouter.use("/Shipping", shippingAddressRoutes);

/* Support & Reports */
portalRouter.use("/UserComplaint", userComplaintRoutes);
portalRouter.use("/Support", supportTeamRoutes);
portalRouter.use(activationReportRoutes);
portalRouter.use(lookupRoutes);

export default portalRouter;
