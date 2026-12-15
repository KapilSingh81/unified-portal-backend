/**
 * @openapi
 * tags:
 *   - name: Device
 *     description: Device stock, SIM, and activation operations
 * /api/Device/GetDeviceList:
 *   post:
 *     tags: [Device]
 *     summary: Get Device List
 *     requestBody:
 *       required: false
 *       content:
 *         application/json:
 *           schema:
 *             type: object
 *             properties:
 *               SearchTerm: { type: string }
 *               user_id: { type: string, format: uuid }
 *               PageNumber: { type: integer }
 *               PageSize: { type: integer }
 *     responses:
 *       '200':
 *         description: Request completed
 *       '401':
 *         description: Authentication required
 * /api/Device/ExportDeviceList:
 *   post:
 *     tags: [Device]
 *     summary: Export Device List
 *     requestBody:
 *       required: false
 *       content:
 *         application/json:
 *           schema:
 *             type: object
 *             properties:
 *               SearchTerm: { type: string }
 *               user_id: { type: string, format: uuid }
 *               PageNumber: { type: integer }
 *               PageSize: { type: integer }
 *     responses:
 *       '200':
 *         description: Request completed
 *       '401':
 *         description: Authentication required
 * /api/Device/VerifyUploadDeviceData:
 *   post:
 *     tags: [Device]
 *     summary: Verify Upload Device Data
 *     requestBody:
 *       required: true
 *       content:
 *         multipart/form-data:
 *           schema:
 *             type: object
 *             required: [file, fk_device_type_id, fk_make_id, fk_model_id, fk_sim_type_id, backend_id]
 *             properties:
 *               fk_device_type_id: { type: integer }
 *               fk_make_id: { type: integer }
 *               fk_model_id: { type: integer }
 *               fk_sim_type_id: { type: integer }
 *               backend_id: { type: integer }
 *               file: { type: string, format: binary }
 *     responses:
 *       '200':
 *         description: Request completed
 *       '401':
 *         description: Authentication required
 * /api/Device/UploadDeviceData:
 *   post:
 *     tags: [Device]
 *     summary: Upload Device Data
 *     requestBody:
 *       required: true
 *       content:
 *         multipart/form-data:
 *           schema:
 *             type: object
 *             required: [file, fk_device_type_id, fk_make_id, fk_model_id, fk_sim_type_id, backend_id]
 *             properties:
 *               fk_device_type_id: { type: integer }
 *               fk_make_id: { type: integer }
 *               fk_model_id: { type: integer }
 *               fk_sim_type_id: { type: integer }
 *               backend_id: { type: integer }
 *               file: { type: string, format: binary }
 *     responses:
 *       '200':
 *         description: Request completed
 *       '401':
 *         description: Authentication required
 * /api/Device/AddStockDevice:
 *   post:
 *     tags: [Device]
 *     summary: Add Stock Device
 *     requestBody:
 *       required: true
 *       content:
 *         application/json:
 *           schema:
 *             type: object
 *             required: [uid, imei, iccid, fk_device_type_id, fk_make_id, fk_model_id, fk_sim_type_id, backend_id]
 *             properties:
 *               fk_device_type_id: { type: integer }
 *               fk_make_id: { type: integer }
 *               fk_model_id: { type: integer }
 *               fk_sim_type_id: { type: integer }
 *               backend_id: { type: integer }
 *               uid: { type: string }
 *               imei: { type: string }
 *               iccid: { type: string }
 *     responses:
 *       '200':
 *         description: Request completed
 *       '401':
 *         description: Authentication required
 *       '201':
 *         description: Device created
 * /api/Device/AddDevice:
 *   post:
 *     tags: [Device]
 *     summary: Add Device
 *     requestBody:
 *       required: false
 *       content:
 *         application/json:
 *           schema:
 *             type: object
 *             additionalProperties: true
 *     responses:
 *       '200':
 *         description: Request completed
 *       '401':
 *         description: Authentication required
 *       '201':
 *         description: Device created
 * /api/Device/UpdateDevice:
 *   post:
 *     tags: [Device]
 *     summary: Update Device
 *     requestBody:
 *       required: false
 *       content:
 *         application/json:
 *           schema:
 *             type: object
 *             additionalProperties: true
 *     responses:
 *       '200':
 *         description: Request completed
 *       '401':
 *         description: Authentication required
 * /api/Device/GetDeviceSimStatusList:
 *   post:
 *     tags: [Device]
 *     summary: Get Device Sim Status List
 *     requestBody:
 *       required: false
 *       content:
 *         application/json:
 *           schema:
 *             type: object
 *             additionalProperties: true
 *     responses:
 *       '200':
 *         description: Request completed
 *       '401':
 *         description: Authentication required
 * /api/Device/GetDeviceSimStatusListV2:
 *   post:
 *     tags: [Device]
 *     summary: Get Device Sim Status List V2
 *     requestBody:
 *       required: false
 *       content:
 *         application/json:
 *           schema:
 *             type: object
 *             additionalProperties: true
 *     responses:
 *       '200':
 *         description: Request completed
 *       '401':
 *         description: Authentication required
 * /api/Device/ModifySimInformation:
 *   post:
 *     tags: [Device]
 *     summary: Modify Sim Information
 *     requestBody:
 *       required: false
 *       content:
 *         application/json:
 *           schema:
 *             type: object
 *             additionalProperties: true
 *     responses:
 *       '200':
 *         description: Request completed
 *       '401':
 *         description: Authentication required
 * /api/Device/GetUserDeviceInventory:
 *   post:
 *     tags: [Device]
 *     summary: Get User Device Inventory
 *     requestBody:
 *       required: false
 *       content:
 *         application/json:
 *           schema:
 *             type: object
 *             additionalProperties: true
 *     responses:
 *       '200':
 *         description: Request completed
 *       '401':
 *         description: Authentication required
 * /api/Device/GetUserDeviceInventoryAll:
 *   post:
 *     tags: [Device]
 *     summary: Get User Device Inventory All
 *     requestBody:
 *       required: false
 *       content:
 *         application/json:
 *           schema:
 *             type: object
 *             additionalProperties: true
 *     responses:
 *       '200':
 *         description: Request completed
 *       '401':
 *         description: Authentication required
 * /api/Device/GetDeviceListByUserHierarchy:
 *   post:
 *     tags: [Device]
 *     summary: Get Device List By User Hierarchy
 *     requestBody:
 *       required: false
 *       content:
 *         application/json:
 *           schema:
 *             type: object
 *             additionalProperties: true
 *     responses:
 *       '200':
 *         description: Request completed
 *       '401':
 *         description: Authentication required
 * /api/Device/DeviceTransfer:
 *   post:
 *     tags: [Device]
 *     summary: Device Transfer
 *     requestBody:
 *       required: false
 *       content:
 *         application/json:
 *           schema:
 *             type: object
 *             additionalProperties: true
 *     responses:
 *       '200':
 *         description: Request completed
 *       '401':
 *         description: Authentication required
 * /api/Device/DeleteDevice:
 *   post:
 *     tags: [Device]
 *     summary: Delete Device
 *     requestBody:
 *       required: false
 *       content:
 *         application/json:
 *           schema:
 *             type: object
 *             additionalProperties: true
 *     responses:
 *       '200':
 *         description: Request completed
 *       '401':
 *         description: Authentication required
 * /api/Device/UnlinkDevice:
 *   post:
 *     tags: [Device]
 *     summary: Unlink Device
 *     requestBody:
 *       required: false
 *       content:
 *         application/json:
 *           schema:
 *             type: object
 *             additionalProperties: true
 *     responses:
 *       '200':
 *         description: Request completed
 *       '401':
 *         description: Authentication required
 * /api/Device/UpdateSimProvider:
 *   post:
 *     tags: [Device]
 *     summary: Update Sim Provider
 *     requestBody:
 *       required: false
 *       content:
 *         application/json:
 *           schema:
 *             type: object
 *             additionalProperties: true
 *     responses:
 *       '200':
 *         description: Request completed
 *       '401':
 *         description: Authentication required
 * /api/Device/RemoveDeviceData:
 *   post:
 *     tags: [Device]
 *     summary: Remove Device Data
 *     requestBody:
 *       required: false
 *       content:
 *         application/json:
 *           schema:
 *             type: object
 *             additionalProperties: true
 *     responses:
 *       '200':
 *         description: Request completed
 *       '401':
 *         description: Authentication required
 * /api/Device/ValidateUnlinkDevice:
 *   post:
 *     tags: [Device]
 *     summary: Validate Unlink Device
 *     requestBody:
 *       required: false
 *       content:
 *         application/json:
 *           schema:
 *             type: object
 *             additionalProperties: true
 *     responses:
 *       '200':
 *         description: Request completed
 *       '401':
 *         description: Authentication required
 * /api/Device/ValidateUnlinkDeviceBulk:
 *   post:
 *     tags: [Device]
 *     summary: Validate Unlink Device Bulk
 *     requestBody:
 *       required: false
 *       content:
 *         application/json:
 *           schema:
 *             type: object
 *             additionalProperties: true
 *     responses:
 *       '200':
 *         description: Request completed
 *       '401':
 *         description: Authentication required
 * /api/Device/UnlinkDeviceBulk:
 *   post:
 *     tags: [Device]
 *     summary: Unlink Device Bulk
 *     requestBody:
 *       required: false
 *       content:
 *         application/json:
 *           schema:
 *             type: object
 *             additionalProperties: true
 *     responses:
 *       '200':
 *         description: Request completed
 *       '401':
 *         description: Authentication required
 * /api/Device/GetRegistrationTypeList:
 *   get:
 *     tags: [Device]
 *     summary: Get Registration Type List
 *     responses:
 *       '200':
 *         description: Request completed
 *       '401':
 *         description: Authentication required
 * /api/Device/AddActivationInfo:
 *   post:
 *     tags: [Device]
 *     summary: Add Activation Info
 *     requestBody:
 *       required: false
 *       content:
 *         application/json:
 *           schema:
 *             type: object
 *             additionalProperties: true
 *     responses:
 *       '200':
 *         description: Request completed
 *       '401':
 *         description: Authentication required
 * /api/Device/GetActivationInfo:
 *   post:
 *     tags: [Device]
 *     summary: Get Activation Info
 *     requestBody:
 *       required: false
 *       content:
 *         application/json:
 *           schema:
 *             type: object
 *             additionalProperties: true
 *     responses:
 *       '200':
 *         description: Request completed
 *       '401':
 *         description: Authentication required
 * /api/Device/ActivationRequestList:
 *   post:
 *     tags: [Device]
 *     summary: Activation Request List
 *     requestBody:
 *       required: false
 *       content:
 *         application/json:
 *           schema:
 *             type: object
 *             additionalProperties: true
 *     responses:
 *       '200':
 *         description: Request completed
 *       '401':
 *         description: Authentication required
 * /api/Device/UpdateMisDetail:
 *   post:
 *     tags: [Device]
 *     summary: Update Mis Detail
 *     requestBody:
 *       required: false
 *       content:
 *         application/json:
 *           schema:
 *             type: object
 *             additionalProperties: true
 *     responses:
 *       '200':
 *         description: Request completed
 *       '401':
 *         description: Authentication required
 * /api/Device/UploadVehicleCertificate:
 *   post:
 *     tags: [Device]
 *     summary: Upload Vehicle Certificate
 *     requestBody:
 *       required: false
 *       content:
 *         application/json:
 *           schema:
 *             type: object
 *             additionalProperties: true
 *     responses:
 *       '200':
 *         description: Request completed
 *       '401':
 *         description: Authentication required
 * /api/Device/UpdateSimDetail:
 *   post:
 *     tags: [Device]
 *     summary: Update Sim Detail
 *     requestBody:
 *       required: false
 *       content:
 *         application/json:
 *           schema:
 *             type: object
 *             additionalProperties: true
 *     responses:
 *       '200':
 *         description: Request completed
 *       '401':
 *         description: Authentication required
 * /api/Device/UpdateArRequestStatus:
 *   post:
 *     tags: [Device]
 *     summary: Update Ar Request Status
 *     requestBody:
 *       required: false
 *       content:
 *         application/json:
 *           schema:
 *             type: object
 *             additionalProperties: true
 *     responses:
 *       '200':
 *         description: Request completed
 *       '401':
 *         description: Authentication required
 * /api/Device/DeleteArRequest:
 *   post:
 *     tags: [Device]
 *     summary: Delete Ar Request
 *     requestBody:
 *       required: false
 *       content:
 *         application/json:
 *           schema:
 *             type: object
 *             additionalProperties: true
 *     responses:
 *       '200':
 *         description: Request completed
 *       '401':
 *         description: Authentication required
 */
