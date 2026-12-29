import { Router } from "express";
import Auth from "../../middleware/auth.js";
import { attachUserContext } from "../../middleware/portalAuth.js";
import * as ctrl from "../../controller/accountController/accountController.js";

const router = Router();
// Every user sees only their own account; the service checks buyer / seller for each call.
// Not portalAuth: its view-only rule for a Manufacturer is for module pages, and here the Manufacturer
// must save plans and UPI, accept payments and dispatch orders. The services check the role themselves.
router.use(Auth, attachUserContext);

/**
 * @swagger
 * tags:
 *   name: Account
 *   description: Points wallet, UPI payments to the direct seller and device requests
 */

/**
 * @swagger
 * /api/Account/Summary:
 *   get:
 *     summary: "Points balance, seller UPI and counts for the logged-in user"
 *     tags: [Account]
 *     security:
 *       - bearerAuth: []
 *     responses:
 *       200: { description: Success }
 *       400: { description: Invalid input }
 *       403: { description: Not allowed for this role }
 */
router.get("/Summary", ctrl.Summary);

/**
 * @swagger
 * /api/Account/Passbook:
 *   get:
 *     summary: "Points added and used, with the running balance"
 *     tags: [Account]
 *     security:
 *       - bearerAuth: []
 *     parameters:
 *       - { in: query, name: page, schema: { type: string } }
 *       - { in: query, name: limit, schema: { type: string } }
 *       - { in: query, name: from, schema: { type: string } }
 *       - { in: query, name: to, schema: { type: string } }
 *       - { in: query, name: type, schema: { type: string } }
 *     responses:
 *       200: { description: Success }
 *       400: { description: Invalid input }
 *       403: { description: Not allowed for this role }
 */
router.get("/Passbook", ctrl.Passbook);

/**
 * @swagger
 * /api/Account/Buyers:
 *   get:
 *     summary: "Users who pay this seller, with the points they hold"
 *     tags: [Account]
 *     security:
 *       - bearerAuth: []
 *     responses:
 *       200: { description: Success }
 *       400: { description: Invalid input }
 *       403: { description: Not allowed for this role }
 */
router.get("/Buyers", ctrl.Buyers);

/**
 * @swagger
 * /api/Account/SaveUpi:
 *   post:
 *     summary: "Seller: save the UPI ID buyers pay to"
 *     tags: [Account]
 *     security:
 *       - bearerAuth: []
 *     requestBody:
 *       content:
 *         application/json:
 *           schema:
 *             type: object
 *             properties:
 *               upi_id: { type: string }
 *               payee_name: { type: string }
 *     responses:
 *       200: { description: Success }
 *       400: { description: Invalid input }
 *       403: { description: Not allowed for this role }
 */
router.post("/SaveUpi", ctrl.SaveUpi);

/**
 * @swagger
 * /api/Account/UpiQr:
 *   get:
 *     summary: "UPI link and QR code of the seller for an amount"
 *     tags: [Account]
 *     security:
 *       - bearerAuth: []
 *     parameters:
 *       - { in: query, name: amount, schema: { type: string } }
 *     responses:
 *       200: { description: Success }
 *       400: { description: Invalid input }
 *       403: { description: Not allowed for this role }
 */
router.get("/UpiQr", ctrl.UpiQr);

/**
 * @swagger
 * /api/Account/Topups:
 *   get:
 *     summary: "UPI payments, side=sent or received"
 *     tags: [Account]
 *     security:
 *       - bearerAuth: []
 *     parameters:
 *       - { in: query, name: side, schema: { type: string } }
 *       - { in: query, name: status, schema: { type: string } }
 *       - { in: query, name: page, schema: { type: string } }
 *       - { in: query, name: limit, schema: { type: string } }
 *     responses:
 *       200: { description: Success }
 *       400: { description: Invalid input }
 *       403: { description: Not allowed for this role }
 */
router.get("/Topups", ctrl.Topups);

/**
 * @swagger
 * /api/Account/AddTopup:
 *   post:
 *     summary: "Buyer: report a UPI payment with its 12-digit UTR, or cash given to the seller"
 *     tags: [Account]
 *     security:
 *       - bearerAuth: []
 *     requestBody:
 *       content:
 *         application/json:
 *           schema:
 *             type: object
 *             properties:
 *               amount: { type: number }
 *               mode: { type: string, enum: [UPI, CASH], default: UPI }
 *               utr: { type: string, description: Only for UPI }
 *     responses:
 *       200: { description: Success }
 *       400: { description: Invalid input }
 *       403: { description: Not allowed for this role }
 */
router.post("/AddTopup", ctrl.AddTopup);

/**
 * @swagger
 * /api/Account/DecideTopup:
 *   post:
 *     summary: "Seller: confirm (adds points) or reject a payment"
 *     tags: [Account]
 *     security:
 *       - bearerAuth: []
 *     requestBody:
 *       content:
 *         application/json:
 *           schema:
 *             type: object
 *             properties:
 *               id: { type: string }
 *               approve: { type: boolean }
 *               reason: { type: string }
 *     responses:
 *       200: { description: Success }
 *       400: { description: Invalid input }
 *       403: { description: Not allowed for this role }
 */
router.post("/DecideTopup", ctrl.DecideTopup);

/**
 * @swagger
 * /api/Account/DevicePlans:
 *   get:
 *     summary: "Manufacturer: own device plans"
 *     tags: [Account]
 *     security:
 *       - bearerAuth: []
 *     responses:
 *       200: { description: Success }
 *       400: { description: Invalid input }
 *       403: { description: Not allowed for this role }
 */
router.get("/DevicePlans", ctrl.DevicePlans);

/**
 * @swagger
 * /api/Account/SaveDevicePlan:
 *   post:
 *     summary: "Manufacturer: add a plan, or replace one when plan_id is given. period = MONTHLY, QUARTERLY, HALF_YEARLY, ANNUAL or CUSTOM (with dates)"
 *     tags: [Account]
 *     security:
 *       - bearerAuth: []
 *     requestBody:
 *       content:
 *         application/json:
 *           schema:
 *             type: object
 *             properties:
 *               plan_id: { type: integer }
 *               model_id: { type: integer }
 *               period: { type: string }
 *               valid_from: { type: string }
 *               valid_to: { type: string }
 *               price: { type: number }
 *               gst_id: { type: integer }
 *     responses:
 *       200: { description: Success }
 *       400: { description: Invalid input }
 *       403: { description: Not allowed for this role }
 */
router.post("/SaveDevicePlan", ctrl.SaveDevicePlan);

/**
 * @swagger
 * /api/Account/DeleteDevicePlan:
 *   post:
 *     summary: "Manufacturer: remove a plan"
 *     tags: [Account]
 *     security:
 *       - bearerAuth: []
 *     requestBody:
 *       content:
 *         application/json:
 *           schema:
 *             type: object
 *             properties:
 *               plan_id: { type: integer }
 *     responses:
 *       200: { description: Success }
 *       400: { description: Invalid input }
 *       403: { description: Not allowed for this role }
 */
router.post("/DeleteDevicePlan", ctrl.DeleteDevicePlan);

/**
 * @swagger
 * /api/Account/Catalog:
 *   get:
 *     summary: "Buyer: device plans of the Manufacturer"
 *     tags: [Account]
 *     security:
 *       - bearerAuth: []
 *     responses:
 *       200: { description: Success }
 *       400: { description: Invalid input }
 *       403: { description: Not allowed for this role }
 */
router.get("/Catalog", ctrl.Catalog);

/**
 * @swagger
 * /api/Account/Requests:
 *   get:
 *     summary: "Device requests, side=sent or received"
 *     tags: [Account]
 *     security:
 *       - bearerAuth: []
 *     parameters:
 *       - { in: query, name: side, schema: { type: string } }
 *       - { in: query, name: status, schema: { type: string } }
 *       - { in: query, name: page, schema: { type: string } }
 *       - { in: query, name: limit, schema: { type: string } }
 *     responses:
 *       200: { description: Success }
 *       400: { description: Invalid input }
 *       403: { description: Not allowed for this role }
 */
router.get("/Requests", ctrl.Requests);

/**
 * @swagger
 * /api/Account/RequestDevices:
 *   get:
 *     summary: "Devices sent for a request, and the seller's stock for it"
 *     tags: [Account]
 *     security:
 *       - bearerAuth: []
 *     parameters:
 *       - { in: query, name: id, schema: { type: string } }
 *     responses:
 *       200: { description: Success }
 *       400: { description: Invalid input }
 *       403: { description: Not allowed for this role }
 */
router.get("/RequestDevices", ctrl.RequestDevices);

/**
 * @swagger
 * /api/Account/AddRequest:
 *   post:
 *     summary: "Buyer: order devices on a plan, paid with points. expected_total is the total of OrderBill"
 *     tags: [Account]
 *     security:
 *       - bearerAuth: []
 *     requestBody:
 *       content:
 *         application/json:
 *           schema:
 *             type: object
 *             properties:
 *               plan_id: { type: integer }
 *               quantity: { type: integer }
 *               shipping_id: { type: integer }
 *               expected_total: { type: number }
 *               remarks: { type: string }
 *     responses:
 *       200: { description: Success }
 *       400: { description: Invalid input }
 *       403: { description: Not allowed for this role }
 */
router.post("/AddRequest", ctrl.AddRequest);

/**
 * @swagger
 * /api/Account/OrderBill:
 *   get:
 *     summary: "Buyer: bill of an order before it is placed. Same state = CGST + SGST, another state = IGST"
 *     tags: [Account]
 *     security:
 *       - bearerAuth: []
 *     parameters:
 *       - { in: query, name: plan_id, required: true, schema: { type: integer } }
 *       - { in: query, name: quantity, required: true, schema: { type: integer } }
 *       - { in: query, name: shipping_id, required: true, schema: { type: integer } }
 *     responses:
 *       200: { description: Success }
 *       400: { description: Invalid input }
 *       403: { description: Not allowed for this role }
 */
router.get("/OrderBill", ctrl.OrderBill);

/**
 * @swagger
 * /api/Account/ShippingAddresses:
 *   get:
 *     summary: "Buyer: own shipping addresses"
 *     tags: [Account]
 *     security:
 *       - bearerAuth: []
 *     responses:
 *       200: { description: Success }
 *       400: { description: Invalid input }
 *       403: { description: Not allowed for this role }
 */
router.get("/ShippingAddresses", ctrl.ShippingAddresses);

/**
 * @swagger
 * /api/Account/SaveShippingAddress:
 *   post:
 *     summary: "Buyer: add a shipping address, or change one when ShipingId is given"
 *     tags: [Account]
 *     security:
 *       - bearerAuth: []
 *     requestBody:
 *       content:
 *         application/json:
 *           schema:
 *             type: object
 *             properties:
 *               ShipingId: { type: integer }
 *               OrgName: { type: string }
 *               Address: { type: string }
 *               pk_state_id: { type: integer }
 *               pk_city_id: { type: integer }
 *               PinCode: { type: string }
 *               contact_person_name: { type: string }
 *               contact_person_mobile: { type: string }
 *               contact_person_email: { type: string }
 *               isDefault: { type: boolean }
 *     responses:
 *       200: { description: Success }
 *       400: { description: Invalid input }
 *       403: { description: Not allowed for this role }
 */
router.post("/SaveShippingAddress", ctrl.SaveShippingAddress);

/**
 * @swagger
 * /api/Account/DeleteShippingAddress:
 *   post:
 *     summary: "Buyer: delete a shipping address"
 *     tags: [Account]
 *     security:
 *       - bearerAuth: []
 *     requestBody:
 *       content:
 *         application/json:
 *           schema:
 *             type: object
 *             properties:
 *               ShipingId: { type: integer }
 *     responses:
 *       200: { description: Success }
 *       400: { description: Invalid input }
 *       403: { description: Not allowed for this role }
 */
router.post("/DeleteShippingAddress", ctrl.DeleteShippingAddress);

/**
 * @swagger
 * /api/Account/AcceptRequest:
 *   post:
 *     summary: "Seller: accept a pending order"
 *     tags: [Account]
 *     security:
 *       - bearerAuth: []
 *     requestBody:
 *       content:
 *         application/json:
 *           schema:
 *             type: object
 *             properties:
 *               id: { type: string }
 *     responses:
 *       200: { description: Success }
 *       400: { description: Invalid input }
 *       403: { description: Not allowed for this role }
 */
router.post("/AcceptRequest", ctrl.AcceptRequest);

/**
 * @swagger
 * /api/Account/DispatchRequest:
 *   post:
 *     summary: "Seller: send devices for a request (all or some)"
 *     tags: [Account]
 *     security:
 *       - bearerAuth: []
 *     requestBody:
 *       content:
 *         application/json:
 *           schema:
 *             type: object
 *             properties:
 *               id: { type: string }
 *               device_ids: { type: array, items: { type: integer } }
 *               docket_no: { type: string }
 *     responses:
 *       200: { description: Success }
 *       400: { description: Invalid input }
 *       403: { description: Not allowed for this role }
 */
router.post("/DispatchRequest", ctrl.DispatchRequest);

/**
 * @swagger
 * /api/Account/RejectRequest:
 *   post:
 *     summary: "Seller: close a request and return the points of unsent devices"
 *     tags: [Account]
 *     security:
 *       - bearerAuth: []
 *     requestBody:
 *       content:
 *         application/json:
 *           schema:
 *             type: object
 *             properties:
 *               id: { type: string }
 *               reason: { type: string }
 *     responses:
 *       200: { description: Success }
 *       400: { description: Invalid input }
 *       403: { description: Not allowed for this role }
 */
router.post("/RejectRequest", ctrl.RejectRequest);

/**
 * @swagger
 * /api/Account/CancelRequest:
 *   post:
 *     summary: "Buyer: cancel an order before it is accepted"
 *     tags: [Account]
 *     security:
 *       - bearerAuth: []
 *     requestBody:
 *       content:
 *         application/json:
 *           schema:
 *             type: object
 *             properties:
 *               id: { type: string }
 *     responses:
 *       200: { description: Success }
 *       400: { description: Invalid input }
 *       403: { description: Not allowed for this role }
 */
router.post("/CancelRequest", ctrl.CancelRequest);

/**
 * @swagger
 * /api/Account/RenewDevices:
 *   get:
 *     summary: "Customer: own devices with the last day of their plan"
 *     tags: [Account]
 *     security:
 *       - bearerAuth: []
 *     responses:
 *       200: { description: Success }
 *       400: { description: Invalid input }
 *       403: { description: Not allowed for this role }
 */
router.get("/RenewDevices", ctrl.RenewDevices);

/**
 * @swagger
 * /api/Account/RenewOptions:
 *   post:
 *     summary: "Customer: every running plan for the chosen devices, with the new last days and the bill"
 *     tags: [Account]
 *     security:
 *       - bearerAuth: []
 *     requestBody:
 *       content:
 *         application/json:
 *           schema:
 *             type: object
 *             properties:
 *               device_ids: { type: array, items: { type: integer } }
 *     responses:
 *       200: { description: Success }
 *       400: { description: Invalid input }
 *       403: { description: Not allowed for this role }
 */
router.post("/RenewOptions", ctrl.RenewOptions);

/**
 * @swagger
 * /api/Account/Renew:
 *   post:
 *     summary: "Customer: renew devices. Points are taken and the new validity starts at once"
 *     tags: [Account]
 *     security:
 *       - bearerAuth: []
 *     requestBody:
 *       content:
 *         application/json:
 *           schema:
 *             type: object
 *             properties:
 *               plan_id: { type: integer }
 *               expected_total: { type: number }
 *               devices: { type: array, items: { type: object, properties: { device_id: { type: integer }, valid_to: { type: string, format: date } } } }
 *     responses:
 *       200: { description: Success }
 *       400: { description: Invalid input }
 *       403: { description: Not allowed for this role }
 */
router.post("/Renew", ctrl.Renew);

/**
 * @swagger
 * /api/Account/Renewals:
 *   get:
 *     summary: "Renewals: mine (side = sent) or those of my customers (side = received)"
 *     tags: [Account]
 *     security:
 *       - bearerAuth: []
 *     parameters:
 *       - { in: query, name: side, schema: { type: string } }
 *       - { in: query, name: page, schema: { type: integer } }
 *       - { in: query, name: limit, schema: { type: integer } }
 *     responses:
 *       200: { description: Success }
 *       400: { description: Invalid input }
 *       403: { description: Not allowed for this role }
 */
router.get("/Renewals", ctrl.Renewals);

/**
 * @swagger
 * /api/Account/RenewalDevices:
 *   get:
 *     summary: "Devices of one renewal"
 *     tags: [Account]
 *     security:
 *       - bearerAuth: []
 *     parameters:
 *       - { in: query, name: id, schema: { type: string } }
 *     responses:
 *       200: { description: Success }
 *       400: { description: Invalid input }
 *       403: { description: Not allowed for this role }
 */
router.get("/RenewalDevices", ctrl.RenewalDevices);

export default router;
