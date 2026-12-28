import { Router } from "express";
import { portalAuth, requireFitmentForCustomer, requireStaffPermission } from "../../middleware/portalAuth.js";
import * as ctrl from "../../controller/masterController/vehicleMasterController.js";

const router = Router();
router.use(...portalAuth);
const staffMay = (flag) => requireStaffPermission(["/portal/inventory/vehicles"], flag);

/**
 * @swagger
 * tags:
 *   name: Vehicle Master
 *   description: Vehicle master APIs (vehicle, owner and expiry details)
 *
 * components:
 *   schemas:
 *     VehicleMasterInput:
 *       type: object
 *       required: [user_id, reg_no, vehicle_class, chassis_no, engine_no, manufacturer_name, model, fuel_type, reg_date, fk_state_id, owner_name, rc_expiry_date, insurance_upto]
 *       properties:
 *         user_id: { type: string, format: uuid, description: "Customer the vehicle belongs to" }
 *         reg_no: { type: string, example: UP33BC0660 }
 *         vehicle_class: { type: string, example: Motor Car(LMV) }
 *         chassis_no: { type: string, example: MALA851CLJM815654 }
 *         engine_no: { type: string, example: G4LAJM809517 }
 *         manufacturer_name: { type: string, example: HYUNDAI MOTOR INDIA LTD }
 *         model: { type: string, example: GRAND I10 SPORTZ 1.2 }
 *         fuel_type: { type: string, enum: [PETROL, DIESEL, CNG, LPG, ELECTRIC, PETROL/CNG, PETROL/LPG, HYBRID] }
 *         vehicle_colour: { type: string, example: POLAR WHITE }
 *         reg_date: { type: string, format: date, example: "2018-12-22" }
 *         fk_state_id: { type: integer, example: 9, description: "State_Master.StateId (State/StateList)" }
 *         is_commercial: { type: boolean, example: false, description: "If true, fitness_upto and permit_upto become required" }
 *         owner_name: { type: string, example: ASHISH KUMAR SHARMA }
 *         owner_father_name: { type: string }
 *         owner_mobile: { type: string, example: "9876543210" }
 *         owner_address: { type: string, example: "Rae Bareli, 229001" }
 *         rc_expiry_date: { type: string, format: date, example: "2033-12-21" }
 *         tax_upto: { type: string, format: date }
 *         insurance_company: { type: string }
 *         insurance_policy_no: { type: string }
 *         insurance_upto: { type: string, format: date, example: "2026-11-25" }
 *         pucc_upto: { type: string, format: date }
 *         fitness_upto: { type: string, format: date }
 *         permit_upto: { type: string, format: date }
 */

/**
 * @swagger
 * /api/VehicleMaster/GetVehicleMasterList:
 *   get:
 *     summary: Get list of vehicles of one customer
 *     tags: [Vehicle Master]
 *     security:
 *       - bearerAuth: []
 *     parameters:
 *       - { in: query, name: user_id, required: true, schema: { type: string, format: uuid } }
 *       - { in: query, name: searchText, schema: { type: string } }
 *       - { in: query, name: pageNumber, schema: { type: integer, default: 1 } }
 *       - { in: query, name: pageSize, schema: { type: integer, default: 500 } }
 *     responses:
 *       200: { description: Vehicles fetched successfully }
 */
router.get("/GetVehicleMasterList", requireFitmentForCustomer, staffMay("can_view"), ctrl.getVehicleMasterList);

/**
 * @swagger
 * /api/VehicleMaster/GetVehicleMaster/{id}:
 *   get:
 *     summary: Get a vehicle by id
 *     tags: [Vehicle Master]
 *     security:
 *       - bearerAuth: []
 *     parameters:
 *       - { in: path, name: id, required: true, schema: { type: integer } }
 *     responses:
 *       200: { description: Vehicle fetched successfully }
 *       404: { description: Vehicle not found }
 */
router.get("/GetVehicleMaster/:id", staffMay("can_view"), ctrl.getVehicleMasterById);

/**
 * @swagger
 * /api/VehicleMaster/AddVehicleMaster:
 *   post:
 *     summary: Add a new vehicle
 *     tags: [Vehicle Master]
 *     security:
 *       - bearerAuth: []
 *     requestBody:
 *       required: true
 *       content:
 *         application/json:
 *           schema: { $ref: '#/components/schemas/VehicleMasterInput' }
 *     responses:
 *       201: { description: Vehicle added successfully }
 *       400: { description: Validation error }
 *       409: { description: Duplicate registration / chassis / engine number }
 */
router.post("/AddVehicleMaster", staffMay("can_add"), ctrl.AddVehicleMaster);

/**
 * @swagger
 * /api/VehicleMaster/UpdateVehicleMaster:
 *   post:
 *     summary: Update an existing vehicle
 *     tags: [Vehicle Master]
 *     security:
 *       - bearerAuth: []
 *     requestBody:
 *       required: true
 *       content:
 *         application/json:
 *           schema:
 *             allOf:
 *               - $ref: '#/components/schemas/VehicleMasterInput'
 *               - type: object
 *                 required: [pk_vehicle_id]
 *                 properties:
 *                   pk_vehicle_id: { type: integer, example: 1 }
 *     responses:
 *       200: { description: Vehicle updated successfully }
 *       404: { description: Vehicle not found }
 *       409: { description: Duplicate registration / chassis / engine number }
 */
router.post("/UpdateVehicleMaster", staffMay("can_edit"), ctrl.UpdateVehicleMaster);

/**
 * @swagger
 * /api/VehicleMaster/DeleteVehicleMaster:
 *   post:
 *     summary: Soft-delete a vehicle
 *     tags: [Vehicle Master]
 *     security:
 *       - bearerAuth: []
 *     requestBody:
 *       required: true
 *       content:
 *         application/json:
 *           schema:
 *             type: object
 *             required: [pk_vehicle_id]
 *             properties:
 *               pk_vehicle_id: { type: integer, example: 1 }
 *     responses:
 *       200: { description: Vehicle deleted successfully }
 *       404: { description: Vehicle not found }
 */
router.post("/DeleteVehicleMaster", staffMay("can_delete"), ctrl.DeleteVehicleMaster);

/**
 * @swagger
 * /api/VehicleMaster/VahanConfig:
 *   get:
 *     summary: Price per paid Vahan RC lookup
 *     tags: [Vehicle Master]
 *     security:
 *       - bearerAuth: []
 *     responses:
 *       200: { description: "{ price, currency, enabled }" }
 */
router.get("/VahanConfig", ctrl.GetVahanConfig);

/**
 * @swagger
 * /api/VehicleMaster/VahanCreateOrder:
 *   post:
 *     summary: Create a Razorpay order for one RC lookup
 *     description: >
 *       Returns 409 if the vehicle already exists (no charge). If the same vehicle was fetched in the
 *       last 24h, or a paid lookup is pending after an RC failure, RC data is returned with charged=false
 *       and no order is created.
 *     tags: [Vehicle Master]
 *     security:
 *       - bearerAuth: []
 *     requestBody:
 *       required: true
 *       content:
 *         application/json:
 *           schema:
 *             type: object
 *             required: [vehicle_num]
 *             properties:
 *               vehicle_num: { type: string, example: UP33BC0660 }
 *     responses:
 *       200: { description: "Order created (payment_required=true) or RC data (vehicle)" }
 *       409: { description: Vehicle already exists }
 */
router.post("/VahanCreateOrder", staffMay("can_add"), ctrl.VahanCreateOrder);

/**
 * @swagger
 * /api/VehicleMaster/VahanVerifyAndFetch:
 *   post:
 *     summary: Verify Razorpay payment and fetch RC details
 *     description: Re-send the same body after a 502 to retry the RC fetch without paying again.
 *     tags: [Vehicle Master]
 *     security:
 *       - bearerAuth: []
 *     requestBody:
 *       required: true
 *       content:
 *         application/json:
 *           schema:
 *             type: object
 *             required: [razorpay_order_id, razorpay_payment_id, razorpay_signature]
 *             properties:
 *               razorpay_order_id: { type: string }
 *               razorpay_payment_id: { type: string }
 *               razorpay_signature: { type: string }
 *     responses:
 *       200: { description: "RC details mapped to vehicle master fields (data.vehicle)" }
 *       400: { description: Payment verification failed }
 *       502: { description: "RC API failed; data.retry tells if a free retry is allowed" }
 */
router.post("/VahanVerifyAndFetch", staffMay("can_add"), ctrl.VahanVerifyAndFetch);

export default router;
