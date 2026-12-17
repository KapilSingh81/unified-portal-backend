SET NOCOUNT ON;
SET XACT_ABORT ON;

IF DB_NAME() <> N'CentralAuth'
    THROW 50001, 'Run this migration in CentralAuth.', 1;

BEGIN TRANSACTION;
IF COL_LENGTH(N'dbo.Master_GST', N'IsDeleted') IS NULL
    ALTER TABLE dbo.Master_GST ADD IsDeleted bit NOT NULL CONSTRAINT DF_Master_GST_IsDeleted DEFAULT (0);

IF COL_LENGTH(N'dbo.Master_GST', N'deleted_date') IS NULL
    ALTER TABLE dbo.Master_GST ADD deleted_date datetime2(3) NULL;
COMMIT TRANSACTION;
