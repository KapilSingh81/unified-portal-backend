SET XACT_ABORT ON;
BEGIN TRANSACTION;
IF OBJECT_ID(N'dbo.Driver_Master', N'U') IS NULL
BEGIN
  CREATE TABLE dbo.Driver_Master (
    pk_driver_id INT IDENTITY(1,1) PRIMARY KEY,
    company_id CHAR(36) NOT NULL,
    driver_name NVARCHAR(120) NOT NULL,
    mobile NVARCHAR(10) NOT NULL,
    alternate_mobile NVARCHAR(10) NULL,
    email NVARCHAR(150) NULL,
    date_of_birth DATE NULL,
    blood_group NVARCHAR(3) NULL,
    address NVARCHAR(350) NULL,
    city NVARCHAR(80) NULL,
    state NVARCHAR(80) NULL,
    pincode NVARCHAR(6) NULL,
    license_number NVARCHAR(32) NOT NULL,
    license_class NVARCHAR(60) NULL,
    issuing_authority NVARCHAR(120) NULL,
    license_issue_date DATE NULL,
    license_expiry_date DATE NOT NULL,
    employee_code NVARCHAR(40) NULL,
    joining_date DATE NULL,
    emergency_contact NVARCHAR(120) NULL,
    emergency_relationship NVARCHAR(60) NULL,
    emergency_mobile NVARCHAR(10) NULL,
    remarks NVARCHAR(300) NULL,
    is_active BIT NOT NULL DEFAULT 1,
    CreatedBy CHAR(36) NOT NULL,
    CreatedDate DATETIMEOFFSET(3) NOT NULL DEFAULT SYSDATETIMEOFFSET(),
    UpdatedBy CHAR(36) NULL,
    UpdatedDate DATETIMEOFFSET(3) NULL,
    DeletedBy CHAR(36) NULL,
    DeletedDate DATETIMEOFFSET(3) NULL,
    is_deleted BIT NOT NULL DEFAULT 0
  );
END;

-- The portal can also create the table at startup via sequelize.sync().
IF COLUMNPROPERTY(OBJECT_ID('dbo.Driver_Master'),'is_active','AllowsNull') = 1
  ALTER TABLE dbo.Driver_Master ALTER COLUMN is_active BIT NOT NULL;
IF COLUMNPROPERTY(OBJECT_ID('dbo.Driver_Master'),'is_deleted','AllowsNull') = 1
  ALTER TABLE dbo.Driver_Master ALTER COLUMN is_deleted BIT NOT NULL;
IF COLUMNPROPERTY(OBJECT_ID('dbo.Driver_Master'),'CreatedDate','AllowsNull') = 1
  ALTER TABLE dbo.Driver_Master ALTER COLUMN CreatedDate DATETIMEOFFSET(7) NOT NULL;
IF NOT EXISTS (SELECT 1 FROM sys.default_constraints WHERE parent_object_id=OBJECT_ID('dbo.Driver_Master')
  AND COL_NAME(parent_object_id,parent_column_id)='CreatedDate')
  ALTER TABLE dbo.Driver_Master ADD DEFAULT SYSDATETIMEOFFSET() FOR CreatedDate;
IF OBJECT_ID('dbo.FK_Driver_Master_company_id') IS NULL
  ALTER TABLE dbo.Driver_Master ADD CONSTRAINT FK_Driver_Master_company_id
    FOREIGN KEY (company_id) REFERENCES dbo.company_master(id);
IF OBJECT_ID('dbo.FK_Driver_Master_CreatedBy') IS NULL
  ALTER TABLE dbo.Driver_Master ADD CONSTRAINT FK_Driver_Master_CreatedBy
    FOREIGN KEY (CreatedBy) REFERENCES dbo.user_master(id);
IF OBJECT_ID('dbo.FK_Driver_Master_UpdatedBy') IS NULL
  ALTER TABLE dbo.Driver_Master ADD CONSTRAINT FK_Driver_Master_UpdatedBy
    FOREIGN KEY (UpdatedBy) REFERENCES dbo.user_master(id);
IF OBJECT_ID('dbo.FK_Driver_Master_DeletedBy') IS NULL
  ALTER TABLE dbo.Driver_Master ADD CONSTRAINT FK_Driver_Master_DeletedBy
    FOREIGN KEY (DeletedBy) REFERENCES dbo.user_master(id);
IF OBJECT_ID('dbo.CK_Driver_Master_Dates') IS NULL
  ALTER TABLE dbo.Driver_Master ADD CONSTRAINT CK_Driver_Master_Dates
    CHECK (license_issue_date IS NULL OR license_issue_date <= license_expiry_date);
IF OBJECT_ID('dbo.CK_Driver_Master_Delete') IS NULL
  ALTER TABLE dbo.Driver_Master ADD CONSTRAINT CK_Driver_Master_Delete
    CHECK ((is_deleted = 0 AND DeletedBy IS NULL AND DeletedDate IS NULL)
        OR (is_deleted = 1 AND DeletedBy IS NOT NULL AND DeletedDate IS NOT NULL AND is_active = 0));
IF NOT EXISTS (SELECT 1 FROM sys.indexes WHERE object_id=OBJECT_ID('dbo.Driver_Master') AND name='UX_Driver_Master_License')
  CREATE UNIQUE INDEX UX_Driver_Master_License ON dbo.Driver_Master(company_id, license_number)
    WHERE is_deleted = 0;
IF NOT EXISTS (SELECT 1 FROM sys.indexes WHERE object_id=OBJECT_ID('dbo.Driver_Master') AND name='IX_Driver_Master_List')
  CREATE INDEX IX_Driver_Master_List ON dbo.Driver_Master(company_id, is_deleted, pk_driver_id DESC);
COMMIT TRANSACTION;

IF COL_LENGTH('dbo.Driver_Master', 'emergency_relationship') IS NULL
  ALTER TABLE dbo.Driver_Master ADD emergency_relationship NVARCHAR(60) NULL;
