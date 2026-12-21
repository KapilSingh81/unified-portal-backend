-- Adds the vehicle's State (State_Master.StateId) to Vehicle Master: master_vehicle.fk_state_id.
-- sequelize.sync() does not add columns to an existing table, so run this once.
-- Existing vehicles get NULL and must pick a State the next time they are edited.
SET NOCOUNT ON;
SET XACT_ABORT ON;

IF DB_NAME() <> N'CentralAuth'
    THROW 50001, 'Run this migration in CentralAuth.', 1;

IF COL_LENGTH(N'dbo.master_vehicle', N'fk_state_id') IS NULL
    EXEC sp_executesql N'ALTER TABLE dbo.master_vehicle ADD fk_state_id int NULL;';

IF NOT EXISTS (SELECT 1 FROM sys.indexes WHERE name = N'IX_master_vehicle_state' AND object_id = OBJECT_ID(N'dbo.master_vehicle'))
    EXEC sp_executesql N'CREATE INDEX IX_master_vehicle_state ON dbo.master_vehicle (fk_state_id);';

EXEC sp_executesql N'SELECT COUNT(*) AS vehicles_without_state FROM dbo.master_vehicle WHERE fk_state_id IS NULL AND is_deleted = 0;';
