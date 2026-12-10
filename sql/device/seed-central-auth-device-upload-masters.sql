-- Lookup data required by device upload and its Product dropdown.
SET NOCOUNT ON;
SET XACT_ABORT ON;
IF DB_NAME() <> N'CentralAuth' OR DB_ID(N'CentralVahanGPS') IS NULL
    THROW 50002, 'Run in CentralAuth with CentralVahanGPS available on the same instance.', 1;

BEGIN TRY
    BEGIN TRANSACTION;

    IF OBJECT_ID(N'dbo.Master_GST', N'U') IS NULL
    BEGIN
        CREATE TABLE [dbo].[Master_GST] (
            [Pk_gst_id] bigint NOT NULL IDENTITY,
            [GST_NAME] nvarchar(max) NOT NULL,
            [HSN_CODE] nvarchar(max) NOT NULL,
            [CGST] decimal(18,2) NOT NULL,
            [SGST] decimal(18,2) NOT NULL,
            [IGST] decimal(18,2) NOT NULL,
            [EFF_DATE] datetime2 NOT NULL,
            CONSTRAINT [PK_Master_GST] PRIMARY KEY ([Pk_gst_id])
        );
    END;

    IF EXISTS (
        SELECT src.[pk_device_category_id], src.[device_category_name] COLLATE Latin1_General_100_BIN2, src.[created_date], src.[updated_date], src.[deleted_date], src.[IsDeleted]
        FROM [CentralVahanGPS].[dbo].[store_device_category] AS src
        
        EXCEPT
        SELECT [pk_device_category_id], [device_category_name] COLLATE Latin1_General_100_BIN2, [created_date], [updated_date], [deleted_date], [IsDeleted]
        FROM [dbo].[store_device_category]
    )
    BEGIN
        SET IDENTITY_INSERT [dbo].[store_device_category] ON;
        INSERT INTO [dbo].[store_device_category] ([pk_device_category_id], [device_category_name], [created_date], [updated_date], [deleted_date], [IsDeleted])
        SELECT src.[pk_device_category_id], src.[device_category_name] COLLATE Latin1_General_100_BIN2, src.[created_date], src.[updated_date], src.[deleted_date], src.[IsDeleted]
        FROM [CentralVahanGPS].[dbo].[store_device_category] AS src
        WHERE NOT EXISTS (
            SELECT 1 FROM [dbo].[store_device_category] AS dst WHERE dst.[pk_device_category_id] = src.[pk_device_category_id]
        );
        SET IDENTITY_INSERT [dbo].[store_device_category] OFF;

        IF EXISTS (
            SELECT src.[pk_device_category_id], src.[device_category_name] COLLATE Latin1_General_100_BIN2, src.[created_date], src.[updated_date], src.[deleted_date], src.[IsDeleted] FROM [CentralVahanGPS].[dbo].[store_device_category] AS src
            
            EXCEPT
            SELECT [pk_device_category_id], [device_category_name] COLLATE Latin1_General_100_BIN2, [created_date], [updated_date], [deleted_date], [IsDeleted] FROM [dbo].[store_device_category]
        )
            THROW 50003, 'Source and target values differ for store_device_category.', 1;
    END;

    IF EXISTS (
        SELECT src.[Pk_gst_id], src.[GST_NAME] COLLATE Latin1_General_100_BIN2, src.[HSN_CODE] COLLATE Latin1_General_100_BIN2, src.[CGST], src.[SGST], src.[IGST], src.[EFF_DATE]
        FROM [CentralVahanGPS].[dbo].[Master_GST] AS src
        WHERE EXISTS (SELECT 1 FROM [CentralVahanGPS].[dbo].[store_device_subcategory] AS p WHERE p.fk_gst_id = src.Pk_gst_id)
        EXCEPT
        SELECT [Pk_gst_id], [GST_NAME] COLLATE Latin1_General_100_BIN2, [HSN_CODE] COLLATE Latin1_General_100_BIN2, [CGST], [SGST], [IGST], [EFF_DATE]
        FROM [dbo].[Master_GST]
    )
    BEGIN
        SET IDENTITY_INSERT [dbo].[Master_GST] ON;
        INSERT INTO [dbo].[Master_GST] ([Pk_gst_id], [GST_NAME], [HSN_CODE], [CGST], [SGST], [IGST], [EFF_DATE])
        SELECT src.[Pk_gst_id], src.[GST_NAME] COLLATE Latin1_General_100_BIN2, src.[HSN_CODE] COLLATE Latin1_General_100_BIN2, src.[CGST], src.[SGST], src.[IGST], src.[EFF_DATE]
        FROM [CentralVahanGPS].[dbo].[Master_GST] AS src
        WHERE EXISTS (SELECT 1 FROM [CentralVahanGPS].[dbo].[store_device_subcategory] AS p WHERE p.fk_gst_id = src.Pk_gst_id) AND NOT EXISTS (
            SELECT 1 FROM [dbo].[Master_GST] AS dst WHERE dst.[Pk_gst_id] = src.[Pk_gst_id]
        );
        SET IDENTITY_INSERT [dbo].[Master_GST] OFF;

        IF EXISTS (
            SELECT src.[Pk_gst_id], src.[GST_NAME] COLLATE Latin1_General_100_BIN2, src.[HSN_CODE] COLLATE Latin1_General_100_BIN2, src.[CGST], src.[SGST], src.[IGST], src.[EFF_DATE] FROM [CentralVahanGPS].[dbo].[Master_GST] AS src
            WHERE EXISTS (SELECT 1 FROM [CentralVahanGPS].[dbo].[store_device_subcategory] AS p WHERE p.fk_gst_id = src.Pk_gst_id)
            EXCEPT
            SELECT [Pk_gst_id], [GST_NAME] COLLATE Latin1_General_100_BIN2, [HSN_CODE] COLLATE Latin1_General_100_BIN2, [CGST], [SGST], [IGST], [EFF_DATE] FROM [dbo].[Master_GST]
        )
            THROW 50003, 'Source and target values differ for Master_GST.', 1;
    END;

    IF EXISTS (
        SELECT src.[pk_device_subcategory_id], src.[fk_device_category_id], src.[device_subcategory_name] COLLATE Latin1_General_100_BIN2, src.[created_date], src.[updated_date], src.[deleted_date], src.[IsDeleted], src.[isState], src.[isPlan], src.[fk_gst_id], src.[device_price]
        FROM [CentralVahanGPS].[dbo].[store_device_subcategory] AS src
        
        EXCEPT
        SELECT [pk_device_subcategory_id], [fk_device_category_id], [device_subcategory_name] COLLATE Latin1_General_100_BIN2, [created_date], [updated_date], [deleted_date], [IsDeleted], [isState], [isPlan], [fk_gst_id], [device_price]
        FROM [dbo].[store_device_subcategory]
    )
    BEGIN
        SET IDENTITY_INSERT [dbo].[store_device_subcategory] ON;
        INSERT INTO [dbo].[store_device_subcategory] ([pk_device_subcategory_id], [fk_device_category_id], [device_subcategory_name], [created_date], [updated_date], [deleted_date], [IsDeleted], [isState], [isPlan], [fk_gst_id], [device_price])
        SELECT src.[pk_device_subcategory_id], src.[fk_device_category_id], src.[device_subcategory_name] COLLATE Latin1_General_100_BIN2, src.[created_date], src.[updated_date], src.[deleted_date], src.[IsDeleted], src.[isState], src.[isPlan], src.[fk_gst_id], src.[device_price]
        FROM [CentralVahanGPS].[dbo].[store_device_subcategory] AS src
        WHERE NOT EXISTS (
            SELECT 1 FROM [dbo].[store_device_subcategory] AS dst WHERE dst.[pk_device_subcategory_id] = src.[pk_device_subcategory_id]
        );
        SET IDENTITY_INSERT [dbo].[store_device_subcategory] OFF;

        IF EXISTS (
            SELECT src.[pk_device_subcategory_id], src.[fk_device_category_id], src.[device_subcategory_name] COLLATE Latin1_General_100_BIN2, src.[created_date], src.[updated_date], src.[deleted_date], src.[IsDeleted], src.[isState], src.[isPlan], src.[fk_gst_id], src.[device_price] FROM [CentralVahanGPS].[dbo].[store_device_subcategory] AS src
            
            EXCEPT
            SELECT [pk_device_subcategory_id], [fk_device_category_id], [device_subcategory_name] COLLATE Latin1_General_100_BIN2, [created_date], [updated_date], [deleted_date], [IsDeleted], [isState], [isPlan], [fk_gst_id], [device_price] FROM [dbo].[store_device_subcategory]
        )
            THROW 50003, 'Source and target values differ for store_device_subcategory.', 1;
    END;

    IF EXISTS (
        SELECT src.[pk_device_make_id], src.[device_make_name] COLLATE Latin1_General_100_BIN2, src.[CreatedDate], src.[CreatedBy], src.[UpdatedDate], src.[UpdatedBy], src.[is_deleted]
        FROM [CentralVahanGPS].[dbo].[master_device_make] AS src
        
        EXCEPT
        SELECT [pk_device_make_id], [device_make_name] COLLATE Latin1_General_100_BIN2, [CreatedDate], [CreatedBy], [UpdatedDate], [UpdatedBy], [is_deleted]
        FROM [dbo].[master_device_make]
    )
    BEGIN
        SET IDENTITY_INSERT [dbo].[master_device_make] ON;
        INSERT INTO [dbo].[master_device_make] ([pk_device_make_id], [device_make_name], [CreatedDate], [CreatedBy], [UpdatedDate], [UpdatedBy], [is_deleted])
        SELECT src.[pk_device_make_id], src.[device_make_name] COLLATE Latin1_General_100_BIN2, src.[CreatedDate], src.[CreatedBy], src.[UpdatedDate], src.[UpdatedBy], src.[is_deleted]
        FROM [CentralVahanGPS].[dbo].[master_device_make] AS src
        WHERE NOT EXISTS (
            SELECT 1 FROM [dbo].[master_device_make] AS dst WHERE dst.[pk_device_make_id] = src.[pk_device_make_id]
        );
        SET IDENTITY_INSERT [dbo].[master_device_make] OFF;

        IF EXISTS (
            SELECT src.[pk_device_make_id], src.[device_make_name] COLLATE Latin1_General_100_BIN2, src.[CreatedDate], src.[CreatedBy], src.[UpdatedDate], src.[UpdatedBy], src.[is_deleted] FROM [CentralVahanGPS].[dbo].[master_device_make] AS src
            
            EXCEPT
            SELECT [pk_device_make_id], [device_make_name] COLLATE Latin1_General_100_BIN2, [CreatedDate], [CreatedBy], [UpdatedDate], [UpdatedBy], [is_deleted] FROM [dbo].[master_device_make]
        )
            THROW 50003, 'Source and target values differ for master_device_make.', 1;
    END;

    IF EXISTS (
        SELECT src.[pk_device_model_id], src.[fk_device_make_id], src.[device_model_name] COLLATE Latin1_General_100_BIN2, src.[CreatedDate], src.[CreatedBy], src.[UpdatedDate], src.[UpdatedBy], src.[is_deleted]
        FROM [CentralVahanGPS].[dbo].[master_device_make_model] AS src
        
        EXCEPT
        SELECT [pk_device_model_id], [fk_device_make_id], [device_model_name] COLLATE Latin1_General_100_BIN2, [CreatedDate], [CreatedBy], [UpdatedDate], [UpdatedBy], [is_deleted]
        FROM [dbo].[master_device_make_model]
    )
    BEGIN
        SET IDENTITY_INSERT [dbo].[master_device_make_model] ON;
        INSERT INTO [dbo].[master_device_make_model] ([pk_device_model_id], [fk_device_make_id], [device_model_name], [CreatedDate], [CreatedBy], [UpdatedDate], [UpdatedBy], [is_deleted])
        SELECT src.[pk_device_model_id], src.[fk_device_make_id], src.[device_model_name] COLLATE Latin1_General_100_BIN2, src.[CreatedDate], src.[CreatedBy], src.[UpdatedDate], src.[UpdatedBy], src.[is_deleted]
        FROM [CentralVahanGPS].[dbo].[master_device_make_model] AS src
        WHERE NOT EXISTS (
            SELECT 1 FROM [dbo].[master_device_make_model] AS dst WHERE dst.[pk_device_model_id] = src.[pk_device_model_id]
        );
        SET IDENTITY_INSERT [dbo].[master_device_make_model] OFF;

        IF EXISTS (
            SELECT src.[pk_device_model_id], src.[fk_device_make_id], src.[device_model_name] COLLATE Latin1_General_100_BIN2, src.[CreatedDate], src.[CreatedBy], src.[UpdatedDate], src.[UpdatedBy], src.[is_deleted] FROM [CentralVahanGPS].[dbo].[master_device_make_model] AS src
            
            EXCEPT
            SELECT [pk_device_model_id], [fk_device_make_id], [device_model_name] COLLATE Latin1_General_100_BIN2, [CreatedDate], [CreatedBy], [UpdatedDate], [UpdatedBy], [is_deleted] FROM [dbo].[master_device_make_model]
        )
            THROW 50003, 'Source and target values differ for master_device_make_model.', 1;
    END;

    IF EXISTS (
        SELECT src.[integrator_code], src.[integrator_name] COLLATE Latin1_General_100_BIN2
        FROM [CentralVahanGPS].[dbo].[sim_integrator_master] AS src
        
        EXCEPT
        SELECT [integrator_code], [integrator_name] COLLATE Latin1_General_100_BIN2
        FROM [dbo].[sim_integrator_master]
    )
    BEGIN
        SET IDENTITY_INSERT [dbo].[sim_integrator_master] ON;
        INSERT INTO [dbo].[sim_integrator_master] ([integrator_code], [integrator_name])
        SELECT src.[integrator_code], src.[integrator_name] COLLATE Latin1_General_100_BIN2
        FROM [CentralVahanGPS].[dbo].[sim_integrator_master] AS src
        WHERE NOT EXISTS (
            SELECT 1 FROM [dbo].[sim_integrator_master] AS dst WHERE dst.[integrator_code] = src.[integrator_code]
        );
        SET IDENTITY_INSERT [dbo].[sim_integrator_master] OFF;

        IF EXISTS (
            SELECT src.[integrator_code], src.[integrator_name] COLLATE Latin1_General_100_BIN2 FROM [CentralVahanGPS].[dbo].[sim_integrator_master] AS src
            
            EXCEPT
            SELECT [integrator_code], [integrator_name] COLLATE Latin1_General_100_BIN2 FROM [dbo].[sim_integrator_master]
        )
            THROW 50003, 'Source and target values differ for sim_integrator_master.', 1;
    END;

    IF EXISTS (
        SELECT src.[BackendId], src.[BackendName] COLLATE Latin1_General_100_BIN2, src.[CreatedDate], src.[CreatedBy] COLLATE Latin1_General_100_BIN2, src.[UpdatedDate], src.[UpdatedBy] COLLATE Latin1_General_100_BIN2, src.[IsDeleted]
        FROM [CentralVahanGPS].[dbo].[Backend_Master] AS src
        
        EXCEPT
        SELECT [BackendId], [BackendName] COLLATE Latin1_General_100_BIN2, [CreatedDate], [CreatedBy] COLLATE Latin1_General_100_BIN2, [UpdatedDate], [UpdatedBy] COLLATE Latin1_General_100_BIN2, [IsDeleted]
        FROM [dbo].[Backend_Master]
    )
    BEGIN
        SET IDENTITY_INSERT [dbo].[Backend_Master] ON;
        INSERT INTO [dbo].[Backend_Master] ([BackendId], [BackendName], [CreatedDate], [CreatedBy], [UpdatedDate], [UpdatedBy], [IsDeleted])
        SELECT src.[BackendId], src.[BackendName] COLLATE Latin1_General_100_BIN2, src.[CreatedDate], src.[CreatedBy] COLLATE Latin1_General_100_BIN2, src.[UpdatedDate], src.[UpdatedBy] COLLATE Latin1_General_100_BIN2, src.[IsDeleted]
        FROM [CentralVahanGPS].[dbo].[Backend_Master] AS src
        WHERE NOT EXISTS (
            SELECT 1 FROM [dbo].[Backend_Master] AS dst WHERE dst.[BackendId] = src.[BackendId]
        );
        SET IDENTITY_INSERT [dbo].[Backend_Master] OFF;

        IF EXISTS (
            SELECT src.[BackendId], src.[BackendName] COLLATE Latin1_General_100_BIN2, src.[CreatedDate], src.[CreatedBy] COLLATE Latin1_General_100_BIN2, src.[UpdatedDate], src.[UpdatedBy] COLLATE Latin1_General_100_BIN2, src.[IsDeleted] FROM [CentralVahanGPS].[dbo].[Backend_Master] AS src
            
            EXCEPT
            SELECT [BackendId], [BackendName] COLLATE Latin1_General_100_BIN2, [CreatedDate], [CreatedBy] COLLATE Latin1_General_100_BIN2, [UpdatedDate], [UpdatedBy] COLLATE Latin1_General_100_BIN2, [IsDeleted] FROM [dbo].[Backend_Master]
        )
            THROW 50003, 'Source and target values differ for Backend_Master.', 1;
    END;

    COMMIT TRANSACTION;
END TRY
BEGIN CATCH
    IF XACT_STATE() <> 0 ROLLBACK TRANSACTION;
    THROW;
END CATCH;

SELECT (SELECT COUNT(*) FROM [dbo].[store_device_category]) AS [store_device_category],
       (SELECT COUNT(*) FROM [dbo].[Master_GST]) AS [Master_GST],
       (SELECT COUNT(*) FROM [dbo].[store_device_subcategory]) AS [store_device_subcategory],
       (SELECT COUNT(*) FROM [dbo].[master_device_make]) AS [master_device_make],
       (SELECT COUNT(*) FROM [dbo].[master_device_make_model]) AS [master_device_make_model],
       (SELECT COUNT(*) FROM [dbo].[sim_integrator_master]) AS [sim_integrator_master],
       (SELECT COUNT(*) FROM [dbo].[Backend_Master]) AS [Backend_Master];
