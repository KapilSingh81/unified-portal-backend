-- DeviceController tables generated from the bundled JwtContext SQL Server model.
-- Run against the CentralAuth database. Existing tables and rows are preserved.
SET NOCOUNT ON;
SET XACT_ABORT ON;
IF DB_NAME() <> N'CentralAuth'
    THROW 50001, 'Run this migration in the CentralAuth database.', 1;

BEGIN TRY
    BEGIN TRANSACTION;

    IF OBJECT_ID(N'dbo.[Backend_Master]', N'U') IS NULL
    BEGIN
        CREATE TABLE [dbo].[Backend_Master] (
            [BackendId] int NOT NULL IDENTITY,
            [BackendName] nvarchar(max) NOT NULL,
            [CreatedDate] datetime2 NULL,
            [CreatedBy] nvarchar(max) NULL,
            [UpdatedDate] datetime2 NULL,
            [UpdatedBy] nvarchar(max) NULL,
            [IsDeleted] int NOT NULL,
            CONSTRAINT [PK_Backend_Master] PRIMARY KEY ([BackendId])
        );
    END;

    IF OBJECT_ID(N'dbo.[customer_invoices_products]', N'U') IS NULL
    BEGIN
        CREATE TABLE [dbo].[customer_invoices_products] (
            [customer_product_id] bigint NOT NULL IDENTITY,
            [invoice_id] bigint NOT NULL,
            [customer_id] bigint NOT NULL,
            [product_id] bigint NOT NULL,
            CONSTRAINT [PK_customer_invoices_products] PRIMARY KEY ([customer_product_id])
        );
    END;

    IF OBJECT_ID(N'dbo.[EmployeeMaster]', N'U') IS NULL
    BEGIN
        CREATE TABLE [dbo].[EmployeeMaster] (
            [EmpId] int NOT NULL IDENTITY,
            [RoleId] int NOT NULL,
            [UserName] nvarchar(max) NOT NULL,
            [EmpPassword] nvarchar(max) NULL,
            [EncPassword] nvarchar(max) NOT NULL,
            [FirstName] nvarchar(max) NOT NULL,
            [LastName] nvarchar(max) NULL,
            [DeptId] int NOT NULL,
            [Contact] nvarchar(max) NULL,
            [ParentId] int NOT NULL,
            [IVRSId] nvarchar(max) NULL,
            [EmpStatus] int NOT NULL,
            [Email] nvarchar(max) NULL,
            [LevelId] int NOT NULL,
            [DeviceRegistrationId] nvarchar(max) NULL,
            [IMEINo] nvarchar(max) NULL,
            [OSType] nvarchar(max) NULL,
            [DateOfBirth] datetime2 NULL,
            [DefaultAccessVehicles] int NULL,
            [LoginTime] datetime2 NULL,
            [LogoutTime] datetime2 NULL,
            [RFId] nvarchar(max) NULL,
            [OrgName] nvarchar(max) NULL,
            [AllowARCode] int NULL,
            [GSTNo] nvarchar(max) NULL,
            [PANNo] nvarchar(max) NULL,
            [Address] nvarchar(max) NULL,
            [fk_manufacturer_id] int NULL,
            [fk_distributor_Id] int NULL,
            [fk_delaer_id] int NULL,
            [fk_admin_id] int NULL,
            [pk_state_id] int NULL,
            [pk_city_id] int NULL,
            [profile_image_path] nvarchar(max) NULL,
            [vahan_code1] nvarchar(max) NULL,
            [vahan_code2] nvarchar(max) NULL,
            [rfc_code] nvarchar(max) NULL,
            [Mobile_Verified] bit NOT NULL,
            [Email_Verified] bit NOT NULL,
            [PinCode] nvarchar(max) NULL,
            [created_on] datetime2 NOT NULL,
            [created_by] int NOT NULL,
            [updated_on] datetime2 NOT NULL,
            [updated_by] int NOT NULL,
            [deleted_on] datetime2 NOT NULL,
            [deleted_by] int NOT NULL,
            [is_deleted] bit NOT NULL,
            [is_active] bit NOT NULL,
            [razor_pay_code] nvarchar(max) NULL,
            [razor_pay_by] int NULL,
            [razor_pay_datetime] datetime2 NULL,
            [razor_pay_status] bit NULL,
            [PermissionVersion] bigint NULL,
            [LastPermissionUpdated] datetime2 NULL,
            [CentralUserId] uniqueidentifier NULL,
            CONSTRAINT [PK_EmployeeMaster] PRIMARY KEY ([EmpId])
        );
    END;

    IF OBJECT_ID(N'dbo.[RoleMaster]', N'U') IS NULL
    BEGIN
        CREATE TABLE [dbo].[RoleMaster] (
            [RoleId] int NOT NULL IDENTITY,
            [RoleShortName] nvarchar(max) NOT NULL,
            [RoleName] nvarchar(max) NOT NULL,
            [DeptId] int NOT NULL,
            [ParentId] int NOT NULL,
            [LevelId] int NOT NULL,
            [StaffUser] int NULL,
            [DriverUser] int NULL,
            [DefaultPageApp] nvarchar(max) NULL,
            [NoOfLoginOnOneVehicle] int NULL,
            [NoLoginOnApp] int NULL,
            [NoLoginOnWeb] int NULL,
            [NoLoginOnWindows] int NULL,
            [DefaultMenus] nvarchar(max) NULL,
            [LoginOnVehicle] int NULL,
            [LoginOnLocation] int NULL,
            [ImageOnLogin] int NULL,
            [ImageOnLogout] int NULL,
            [ImageOnVisit] int NULL,
            [TimerLocationData] int NULL,
            [DefaultPageWeb] nvarchar(max) NULL,
            [is_support_group] bit NULL,
            CONSTRAINT [PK_RoleMaster] PRIMARY KEY ([RoleId])
        );
    END;

    IF OBJECT_ID(N'dbo.[RTO_Master]', N'U') IS NULL
    BEGIN
        CREATE TABLE [dbo].[RTO_Master] (
            [RTOId] int NOT NULL IDENTITY,
            [RTOCode] nvarchar(max) NOT NULL,
            [RTOName] nvarchar(max) NOT NULL,
            [CreatedDate] datetime2 NULL,
            [CreatedBy] nvarchar(max) NULL,
            [UpdatedDate] datetime2 NULL,
            [UpdatedBy] nvarchar(max) NULL,
            [IsDeleted] int NOT NULL,
            [pk_StateId] int NOT NULL,
            CONSTRAINT [PK_RTO_Master] PRIMARY KEY ([RTOId])
        );
    END;

    IF OBJECT_ID(N'dbo.[State_Master]', N'U') IS NULL
    BEGIN
        CREATE TABLE [dbo].[State_Master] (
            [StateId] int NOT NULL IDENTITY,
            [StateName] nvarchar(max) NOT NULL,
            [CreatedDate] datetime2 NULL,
            [CreatedBy] nvarchar(max) NULL,
            [UpdatedDate] datetime2 NULL,
            [UpdatedBy] nvarchar(max) NULL,
            [IsDeleted] int NOT NULL,
            [StateCode] nvarchar(max) NULL,
            [VehicleStateCode] nvarchar(max) NULL,
            CONSTRAINT [PK_State_Master] PRIMARY KEY ([StateId])
        );
    END;

    IF OBJECT_ID(N'dbo.[master_device_make]', N'U') IS NULL
    BEGIN
        CREATE TABLE [dbo].[master_device_make] (
            [pk_device_make_id] int NOT NULL IDENTITY,
            [device_make_name] nvarchar(max) NOT NULL,
            [CreatedDate] datetime2 NOT NULL,
            [CreatedBy] int NOT NULL,
            [UpdatedDate] datetime2 NOT NULL,
            [UpdatedBy] int NOT NULL,
            [is_deleted] bit NOT NULL,
            CONSTRAINT [PK_master_device_make] PRIMARY KEY ([pk_device_make_id])
        );
    END;

    IF OBJECT_ID(N'dbo.[master_device_make_model]', N'U') IS NULL
    BEGIN
        CREATE TABLE [dbo].[master_device_make_model] (
            [pk_device_model_id] int NOT NULL IDENTITY,
            [fk_device_make_id] int NOT NULL,
            [device_model_name] nvarchar(max) NOT NULL,
            [CreatedDate] datetime2 NOT NULL,
            [CreatedBy] int NOT NULL,
            [UpdatedDate] datetime2 NOT NULL,
            [UpdatedBy] int NOT NULL,
            [is_deleted] bit NOT NULL,
            CONSTRAINT [PK_master_device_make_model] PRIMARY KEY ([pk_device_model_id])
        );
    END;

    IF OBJECT_ID(N'dbo.[sim_integrator_master]', N'U') IS NULL
    BEGIN
        CREATE TABLE [dbo].[sim_integrator_master] (
            [integrator_code] int NOT NULL IDENTITY,
            [integrator_name] nvarchar(max) NULL,
            CONSTRAINT [PK_sim_integrator_master] PRIMARY KEY ([integrator_code])
        );
    END;

    IF OBJECT_ID(N'dbo.[sim_status_sensorise]', N'U') IS NULL
    BEGIN
        CREATE TABLE [dbo].[sim_status_sensorise] (
            [Sr_No] bigint NOT NULL IDENTITY,
            [SIM_No] nvarchar(max) NOT NULL,
            [Card_State] nvarchar(max) NOT NULL,
            [Card_Status] nvarchar(max) NOT NULL,
            [Customer_Name] nvarchar(max) NOT NULL,
            [Account_No] nvarchar(max) NOT NULL,
            [Order_No] nvarchar(max) NOT NULL,
            [Product] nvarchar(max) NOT NULL,
            [Project] nvarchar(max) NOT NULL,
            [SMS_Usage] nvarchar(max) NOT NULL,
            [Data_usage] nvarchar(max) NOT NULL,
            [IMEI] nvarchar(max) NOT NULL,
            [Bootstrap_Primary_IMSI] nvarchar(max) NOT NULL,
            [Bootstrap_Primary_TSP] nvarchar(max) NOT NULL,
            [Bootstrap_Primary_MSISDN] nvarchar(max) NOT NULL,
            [Bootstrap_Primary_Subscription_Status] nvarchar(max) NOT NULL,
            [Bootstrap_Primary_Activation_Date] nvarchar(max) NOT NULL,
            [Bootstrap_FallBack_IMSI] nvarchar(max) NOT NULL,
            [Bootstrap_FallBack_TSP] nvarchar(max) NOT NULL,
            [Bootstrap_FallBack_MSISDN] nvarchar(max) NOT NULL,
            [Bootstrap_FallBack_Subscription_Status] nvarchar(max) NOT NULL,
            [Bootstrap_FallBack_Activation_Date] nvarchar(max) NOT NULL,
            [Date_of_Changeover_to_Commercial_Plan] nvarchar(max) NOT NULL,
            [Card_End_Date] nvarchar(max) NOT NULL,
            [Commercial_Primary_IMSI] nvarchar(max) NOT NULL,
            [Commercial_Primary_TSP] nvarchar(max) NOT NULL,
            [Commercial_Primary_MSISDN] nvarchar(max) NOT NULL,
            [Commercial_Primary_Subscription_Status] nvarchar(max) NOT NULL,
            [Commercial_Fallback_IMSI] nvarchar(max) NOT NULL,
            [Commercial_Fallback_TSP] nvarchar(max) NOT NULL,
            [Commercial_Fallback_MSISDN] nvarchar(max) NOT NULL,
            [Commercial_Fallback_Subscription_Status] nvarchar(max) NOT NULL,
            [Commercial_Alternate_IMSI] nvarchar(max) NOT NULL,
            [Commercial_Alternate_TSP] nvarchar(max) NOT NULL,
            [Commercial_Alternate_MSISDN] nvarchar(max) NOT NULL,
            [Commercial_Alternate_Subscription_Status] nvarchar(max) NOT NULL,
            [Last_SR_Number] nvarchar(max) NOT NULL,
            [Last_SR_Action] nvarchar(max) NOT NULL,
            [Last_SR_Product] nvarchar(max) NOT NULL,
            [Last_SR_date] nvarchar(max) NOT NULL,
            [Last_SR_Raised_By] nvarchar(max) NOT NULL,
            [F42] nvarchar(max) NOT NULL,
            [fk_manufacture_id] int NOT NULL,
            CONSTRAINT [PK_sim_status_sensorise] PRIMARY KEY ([Sr_No])
        );
    END;

    IF OBJECT_ID(N'dbo.[store_device_category]', N'U') IS NULL
    BEGIN
        CREATE TABLE [dbo].[store_device_category] (
            [pk_device_category_id] bigint NOT NULL IDENTITY,
            [device_category_name] nvarchar(max) NOT NULL,
            [created_date] datetime2 NULL,
            [updated_date] datetime2 NULL,
            [deleted_date] datetime2 NULL,
            [IsDeleted] int NOT NULL,
            CONSTRAINT [PK_store_device_category] PRIMARY KEY ([pk_device_category_id])
        );
    END;

    IF OBJECT_ID(N'dbo.[store_device_subcategory]', N'U') IS NULL
    BEGIN
        CREATE TABLE [dbo].[store_device_subcategory] (
            [pk_device_subcategory_id] bigint NOT NULL IDENTITY,
            [fk_device_category_id] bigint NOT NULL,
            [device_subcategory_name] nvarchar(max) NOT NULL,
            [created_date] datetime2 NULL,
            [updated_date] datetime2 NULL,
            [deleted_date] datetime2 NULL,
            [IsDeleted] int NOT NULL,
            [isState] bit NOT NULL,
            [isPlan] bit NOT NULL,
            [fk_gst_id] bigint NOT NULL,
            [device_price] decimal(18,2) NOT NULL,
            CONSTRAINT [PK_store_device_subcategory] PRIMARY KEY ([pk_device_subcategory_id])
        );
    END;

    IF OBJECT_ID(N'dbo.[vahan_activation_request]', N'U') IS NULL
    BEGIN
        CREATE TABLE [dbo].[vahan_activation_request] (
            [id] bigint NOT NULL IDENTITY,
            [fk_manufacturer_id] int NOT NULL,
            [fk_distributor_Id] int NOT NULL,
            [fk_dealer_id] int NOT NULL,
            [fk_device_id] bigint NOT NULL,
            [fk_state_id] int NOT NULL,
            [fk_rto_id] int NOT NULL,
            [fk_state_backend_map] int NOT NULL,
            [permit_holder_name] nvarchar(max) NOT NULL,
            [permit_holder_mobile] nvarchar(max) NOT NULL,
            [permit_holder_address] nvarchar(max) NOT NULL,
            [permit_holder_aadhar] nvarchar(max) NOT NULL,
            [fk_registration_type] int NOT NULL,
            [vehicle_no] nvarchar(max) NOT NULL,
            [vehicle_mfg_year] int NOT NULL,
            [vehicle_chassis_no] nvarchar(max) NULL,
            [vehicle_engine_no] nvarchar(max) NULL,
            [vehicle_make] nvarchar(max) NULL,
            [vehicle_model] nvarchar(max) NULL,
            [rc_document] nvarchar(max) NULL,
            [fk_created_by] nvarchar(max) NULL,
            [aadhar_document] nvarchar(max) NULL,
            [creation_time] datetime2 NOT NULL,
            [last_update_on] datetime2 NOT NULL,
            [fk_owner_id] int NULL,
            CONSTRAINT [PK_vahan_activation_request] PRIMARY KEY ([id])
        );
    END;

    IF OBJECT_ID(N'dbo.[vahan_activation_request_status]', N'U') IS NULL
    BEGIN
        CREATE TABLE [dbo].[vahan_activation_request_status] (
            [id] bigint NOT NULL IDENTITY,
            [fk_ar_id] bigint NOT NULL,
            [fk_status] int NOT NULL,
            [comment] nvarchar(max) NULL,
            [creation_time] datetime2 NOT NULL,
            [last_update_time] datetime2 NOT NULL,
            CONSTRAINT [PK_vahan_activation_request_status] PRIMARY KEY ([id])
        );
    END;

    IF OBJECT_ID(N'dbo.[vahan_ar_certificate]', N'U') IS NULL
    BEGIN
        CREATE TABLE [dbo].[vahan_ar_certificate] (
            [id] bigint NOT NULL IDENTITY,
            [fk_ar_id] bigint NOT NULL,
            [backend_certificate] nvarchar(max) NULL,
            [vahan_certificate] nvarchar(max) NULL,
            [creation_time] datetime2 NOT NULL,
            [last_update_on] datetime2 NOT NULL,
            CONSTRAINT [PK_vahan_ar_certificate] PRIMARY KEY ([id])
        );
    END;

    IF OBJECT_ID(N'dbo.[vahan_cust_device_master]', N'U') IS NULL
    BEGIN
        CREATE TABLE [dbo].[vahan_cust_device_master] (
            [pk_assigned_id] bigint NOT NULL IDENTITY,
            [fk_device_id] bigint NOT NULL,
            [fk_assigned_to_user_id] bigint NOT NULL,
            [fk_assigned_by_user_id] bigint NOT NULL,
            [assigned_datetime] datetime2 NOT NULL,
            [created_by] bigint NOT NULL,
            [created_date] datetime2 NOT NULL,
            [deleted_by] bigint NULL,
            [deleted_date] datetime2 NULL,
            [is_active] bit NULL,
            CONSTRAINT [PK_vahan_cust_device_master] PRIMARY KEY ([pk_assigned_id])
        );
    END;

    IF OBJECT_ID(N'dbo.[vahan_device_master]', N'U') IS NULL
    BEGIN
        CREATE TABLE [dbo].[vahan_device_master] (
            [device_id] int NOT NULL IDENTITY,
            [device_stage] nvarchar(max) NULL,
            [uid] nvarchar(max) NOT NULL,
            [imei] nvarchar(max) NOT NULL,
            [iccid] nvarchar(max) NOT NULL,
            [fk_manufacture_id] int NOT NULL,
            [fk_distributor_id] int NULL,
            [fk_dealer_id] int NULL,
            [fk_device_type_id] int NULL,
            [created_date] datetime2 NULL,
            [updated_date] datetime2 NULL,
            [is_active] bit NOT NULL,
            [is_deleted] bit NOT NULL,
            [ref_no] nvarchar(max) NULL,
            [fk_device_make_id] int NULL,
            [fk_device_model_id] int NULL,
            [fk_sim_type_id] int NULL,
            [fk_vahan_backend_id] int NULL,
            [created_by] int NULL,
            [deleted_by] int NULL,
            [updated_by] int NULL,
            CONSTRAINT [PK_vahan_device_master] PRIMARY KEY ([device_id])
        );
    END;

    IF OBJECT_ID(N'dbo.[vahan_device_master_delete_log]', N'U') IS NULL
    BEGIN
        CREATE TABLE [dbo].[vahan_device_master_delete_log] (
            [log_id] int NOT NULL IDENTITY,
            [device_id] int NOT NULL,
            [uid] nvarchar(max) NOT NULL,
            [imei] nvarchar(max) NOT NULL,
            [iccid] nvarchar(max) NOT NULL,
            [fk_manufacture_id] int NOT NULL,
            [fk_distributor_id] int NULL,
            [fk_dealer_id] int NULL,
            [fk_device_type_id] int NULL,
            [created_date] datetime2 NULL,
            [updated_date] datetime2 NULL,
            [is_active] bit NOT NULL,
            [is_deleted] bit NOT NULL,
            [ref_no] nvarchar(max) NULL,
            [fk_device_make_id] int NULL,
            [fk_device_model_id] int NULL,
            [fk_sim_type_id] int NULL,
            [deleted_by] bigint NULL,
            [deleted_date] datetime2 NOT NULL,
            CONSTRAINT [PK_vahan_device_master_delete_log] PRIMARY KEY ([log_id])
        );
    END;

    IF OBJECT_ID(N'dbo.[vahan_device_master_log]', N'U') IS NULL
    BEGIN
        CREATE TABLE [dbo].[vahan_device_master_log] (
            [device_log_id] int NOT NULL IDENTITY,
            [uid] nvarchar(max) NOT NULL,
            [imei] nvarchar(max) NOT NULL,
            [iccid] nvarchar(max) NOT NULL,
            [fk_manufacture_id] int NOT NULL,
            [fk_distributor_id] int NULL,
            [fk_dealer_id] int NULL,
            [fk_device_type_id] int NULL,
            [created_date] datetime2 NULL,
            [updated_date] datetime2 NULL,
            [is_active] bit NOT NULL,
            [is_deleted] bit NOT NULL,
            [ref_no] nvarchar(max) NULL,
            [fk_device_make_id] int NULL,
            [fk_device_model_id] int NULL,
            [fk_device_id] int NOT NULL,
            [fk_sim_type_id] int NULL,
            CONSTRAINT [PK_vahan_device_master_log] PRIMARY KEY ([device_log_id])
        );
    END;

    IF OBJECT_ID(N'dbo.[vahan_device_upload]', N'U') IS NULL
    BEGIN
        CREATE TABLE [dbo].[vahan_device_upload] (
            [pk_upload_id] bigint NOT NULL IDENTITY,
            [fk_device_id] int NOT NULL,
            [vahan_sno] nvarchar(max) NOT NULL,
            [vahan_string] nvarchar(max) NOT NULL,
            [creation_date] datetime2 NOT NULL,
            [updated_date] datetime2 NOT NULL,
            CONSTRAINT [PK_vahan_device_upload] PRIMARY KEY ([pk_upload_id])
        );
    END;

    IF OBJECT_ID(N'dbo.[vahan_oem_fitment_certificate_details]', N'U') IS NULL
    BEGIN
        CREATE TABLE [dbo].[vahan_oem_fitment_certificate_details] (
            [id] bigint NOT NULL IDENTITY,
            [fk_ar_id] bigint NOT NULL,
            [calibration_date] datetime2 NULL,
            [recalibration] datetime2 NULL,
            [panic_count] int NULL,
            [invoice_no] nvarchar(max) NULL,
            [invoice_date] datetime2 NULL,
            [device_image] nvarchar(max) NULL,
            [vehicle_image] nvarchar(max) NULL,
            [fitment_image] nvarchar(max) NULL,
            [creation_time] datetime2 NOT NULL,
            [last_update_time] datetime2 NOT NULL,
            [Installation_date] datetime2 NULL,
            [type_tac_no] nvarchar(max) NULL,
            CONSTRAINT [PK_vahan_oem_fitment_certificate_details] PRIMARY KEY ([id])
        );
    END;

    IF OBJECT_ID(N'dbo.[vahan_order_header_master]', N'U') IS NULL
    BEGIN
        CREATE TABLE [dbo].[vahan_order_header_master] (
            [pk_order_header_id] bigint NOT NULL IDENTITY,
            [po_no] nvarchar(max) NOT NULL,
            [order_date] datetime2 NOT NULL,
            [fk_product_id] int NOT NULL,
            [fk_from_manufacture_id] int NOT NULL,
            [fk_from_distributor_id] int NOT NULL,
            [fk_to_dealer_id] int NOT NULL,
            [rate] decimal(18,2) NOT NULL,
            [quantity] int NOT NULL,
            [tax] decimal(18,2) NOT NULL,
            [invoice_no] nvarchar(max) NOT NULL,
            [docket_no] nvarchar(max) NULL,
            [delivery_status] nvarchar(max) NULL,
            [remarks] nvarchar(max) NOT NULL,
            [fk_sales_manager_id] int NOT NULL,
            [creation_time] datetime2 NOT NULL,
            [last_update_on] datetime2 NOT NULL,
            [fk_parent_id] int NOT NULL,
            [fk_client_id] int NOT NULL,
            [auto_invoice_no] nvarchar(max) NOT NULL,
            [isDeleted] int NOT NULL,
            CONSTRAINT [PK_vahan_order_header_master] PRIMARY KEY ([pk_order_header_id])
        );
    END;

    IF OBJECT_ID(N'dbo.[vahan_order_line_master]', N'U') IS NULL
    BEGIN
        CREATE TABLE [dbo].[vahan_order_line_master] (
            [id] bigint NOT NULL IDENTITY,
            [fk_order_header_id] bigint NOT NULL,
            [order_for] int NOT NULL,
            [fk_device_id] bigint NOT NULL,
            [creation_time] datetime2 NOT NULL,
            [last_update_on] datetime2 NOT NULL,
            [fk_request_id] bigint NOT NULL,
            [Issued_by] int NOT NULL,
            [fk_device_type_id] int NULL,
            [fk_manufacturer_id] int NOT NULL,
            [fk_distributor_id] int NOT NULL,
            [fk_dealer_id] int NOT NULL,
            [issue_type] nvarchar(max) NOT NULL,
            CONSTRAINT [PK_vahan_order_line_master] PRIMARY KEY ([id])
        );
    END;

    IF OBJECT_ID(N'dbo.[vahan_registration_type_master]', N'U') IS NULL
    BEGIN
        CREATE TABLE [dbo].[vahan_registration_type_master] (
            [pk_reg_type_id] int NOT NULL IDENTITY,
            [reg_type_name] nvarchar(max) NOT NULL,
            CONSTRAINT [PK_vahan_registration_type_master] PRIMARY KEY ([pk_reg_type_id])
        );
    END;

    IF OBJECT_ID(N'dbo.[vahan_sim_master]', N'U') IS NULL
    BEGIN
        CREATE TABLE [dbo].[vahan_sim_master] (
            [sim_id] bigint NOT NULL IDENTITY,
            [fk_product_id] int NULL,
            [iccid] nvarchar(max) NOT NULL,
            [first_imsi] nvarchar(max) NULL,
            [first_sim] nvarchar(max) NULL,
            [first_tsp] nvarchar(max) NULL,
            [first_status] nvarchar(max) NULL,
            [second_imsi] nvarchar(max) NULL,
            [second_sim] nvarchar(max) NULL,
            [second_tsp] nvarchar(max) NULL,
            [second_status] nvarchar(max) NULL,
            [card_state] nvarchar(max) NULL,
            [card_status] nvarchar(max) NULL,
            [alloted_date] datetime2 NULL,
            [activated_date] datetime2 NULL,
            [valid_till_date] datetime2 NULL,
            [created_date] datetime2 NULL,
            [last_updated_date] datetime2 NULL,
            [fk_integrator_code] int NULL,
            [ticket_id] nvarchar(max) NULL,
            [ticket_status] nvarchar(max) NULL,
            [ticket_action] nvarchar(max) NULL,
            [is_updated] bit NOT NULL,
            [filter_key] nvarchar(max) NULL,
            [in_days] int NULL,
            [sim_plan] nvarchar(max) NULL,
            [singleDualStatus] nvarchar(max) NULL,
            [fallBackIccid] nvarchar(max) NULL,
            [apiResponseCode] nvarchar(max) NULL,
            [apiResponseMsg] nvarchar(max) NULL,
            [ticket_validity] decimal(18,2) NULL,
            [fk_vahan_backend_id] int NULL,
            [fk_request_no] uniqueidentifier NULL,
            CONSTRAINT [PK_vahan_sim_master] PRIMARY KEY ([sim_id])
        );
    END;

    COMMIT TRANSACTION;
END TRY
BEGIN CATCH
    IF XACT_STATE() <> 0 ROLLBACK TRANSACTION;
    THROW;
END CATCH;