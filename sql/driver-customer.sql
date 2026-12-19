SET XACT_ABORT ON;
BEGIN TRANSACTION;
IF COL_LENGTH('dbo.Driver_Master','user_id') IS NULL
  ALTER TABLE dbo.Driver_Master ADD user_id CHAR(36) NULL;
IF NOT EXISTS (SELECT 1 FROM sys.foreign_keys WHERE parent_object_id=OBJECT_ID('dbo.Driver_Master') AND name='FK_Driver_Master_customer')
  EXEC(N'ALTER TABLE dbo.Driver_Master ADD CONSTRAINT FK_Driver_Master_customer FOREIGN KEY (user_id) REFERENCES dbo.user_master(id)');
IF NOT EXISTS (SELECT 1 FROM sys.indexes WHERE object_id=OBJECT_ID('dbo.Driver_Master') AND name='IX_Driver_Master_customer')
  EXEC(N'CREATE INDEX IX_Driver_Master_customer ON dbo.Driver_Master(company_id,user_id,is_deleted,pk_driver_id DESC)');
COMMIT TRANSACTION;
