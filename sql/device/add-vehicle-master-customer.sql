-- Makes Vehicle Master customer-wise: adds master_vehicle.user_id (the customer the vehicle belongs to).
-- sequelize.sync() does not add columns to an existing table, so run this once.
-- Vehicles created before this have user_id NULL and will not show for any customer until they are
-- assigned, e.g. UPDATE dbo.master_vehicle SET user_id = '<customer id>' WHERE pk_vehicle_id = <id>;
SET NOCOUNT ON;
SET XACT_ABORT ON;

IF DB_NAME() <> N'CentralAuth'
    THROW 50001, 'Run this migration in CentralAuth.', 1;

IF COL_LENGTH(N'dbo.master_vehicle', N'user_id') IS NULL
    EXEC sp_executesql N'ALTER TABLE dbo.master_vehicle ADD user_id char(36) NULL;';

-- An earlier draft added user_id as uniqueidentifier; match user_master.id (char(36)) instead.
IF EXISTS (SELECT 1 FROM sys.columns WHERE object_id = OBJECT_ID(N'dbo.master_vehicle') AND name = N'user_id' AND system_type_id = TYPE_ID(N'uniqueidentifier'))
BEGIN
    IF EXISTS (SELECT 1 FROM sys.indexes WHERE name = N'IX_master_vehicle_user' AND object_id = OBJECT_ID(N'dbo.master_vehicle'))
        EXEC sp_executesql N'DROP INDEX IX_master_vehicle_user ON dbo.master_vehicle;';
    EXEC sp_executesql N'ALTER TABLE dbo.master_vehicle ALTER COLUMN user_id char(36) NULL;';
    EXEC sp_executesql N'UPDATE dbo.master_vehicle SET user_id = LOWER(user_id) WHERE user_id IS NOT NULL;';
END

IF NOT EXISTS (SELECT 1 FROM sys.indexes WHERE name = N'IX_master_vehicle_user' AND object_id = OBJECT_ID(N'dbo.master_vehicle'))
    EXEC sp_executesql N'CREATE INDEX IX_master_vehicle_user ON dbo.master_vehicle (user_id);';

EXEC sp_executesql N'SELECT COUNT(*) AS vehicles_without_customer FROM dbo.master_vehicle WHERE user_id IS NULL AND is_deleted = 0;';
