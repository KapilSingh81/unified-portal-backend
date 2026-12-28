-- Adds user_category to role_master: INTERNAL, EXTERNAL or NULL (not set). Optional in Role Master.
-- sequelize.sync() does not add columns to an existing table, so run this once
-- BEFORE starting the updated backend. Safe to re-run.
IF COL_LENGTH('dbo.role_master', 'user_category') IS NULL
    ALTER TABLE dbo.role_master ADD user_category NVARCHAR(20) NULL;
