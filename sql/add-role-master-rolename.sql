-- Adds the rolename column to role_master. The API requires it on create/update;
-- the column stays NULL-able because existing roles have no value until they are edited.
-- sequelize.sync() does not add columns to an existing table, so run this once
-- BEFORE starting the updated backend. Safe to re-run.
IF COL_LENGTH('dbo.role_master', 'rolename') IS NULL
    ALTER TABLE dbo.role_master ADD rolename NVARCHAR(100) NULL;
