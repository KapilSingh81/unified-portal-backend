-- Registration > Route masters (Add Location, Mapping Route with Stops, Add Geo Fence, Route Master, Route Fencing).
-- Ported from SkyITMS. Old table  ->  new table:
--   (proc_StopTypeList)        -> route_stop_type_master
--   Stop_Master                -> route_location_master
--   Stop_Master_Geo_Fence      -> route_geofence_master
--   ROUTES                     -> route_master
--   Route_Stop                 -> route_stop_mapping
--   ROUTES.Fencing_Data        -> route_fencing_master
-- sequelize.sync() also creates these tables at startup; this script is the reviewed, repeatable version
-- (adds the indexes, FKs and the stop-type seed). Safe to run more than once.
SET NOCOUNT ON;
SET XACT_ABORT ON;

IF DB_NAME() <> N'CentralAuth'
    THROW 50001, 'Run this migration in CentralAuth.', 1;

BEGIN TRY
BEGIN TRANSACTION;

IF OBJECT_ID(N'dbo.route_stop_type_master', N'U') IS NULL
CREATE TABLE dbo.route_stop_type_master (
    pk_stop_type_id INT IDENTITY(1,1) PRIMARY KEY,
    company_id CHAR(36) NULL,          -- NULL = global type
    stop_type_name NVARCHAR(100) NOT NULL,
    is_active BIT NOT NULL DEFAULT 1,
    is_deleted BIT NOT NULL DEFAULT 0,
    CreatedBy CHAR(36) NULL,
    CreatedDate DATETIMEOFFSET(7) NOT NULL DEFAULT SYSDATETIMEOFFSET(),
    UpdatedBy CHAR(36) NULL,
    UpdatedDate DATETIMEOFFSET(7) NULL,
    DeletedBy CHAR(36) NULL,
    DeletedDate DATETIMEOFFSET(7) NULL
);

/* Stop Type master audit columns (for tables created before the Stop Type API) */
IF COL_LENGTH(N'dbo.route_stop_type_master', N'UpdatedBy') IS NULL
    ALTER TABLE dbo.route_stop_type_master ADD UpdatedBy CHAR(36) NULL, UpdatedDate DATETIMEOFFSET(7) NULL,
        DeletedBy CHAR(36) NULL, DeletedDate DATETIMEOFFSET(7) NULL;

IF OBJECT_ID(N'dbo.route_location_master', N'U') IS NULL
CREATE TABLE dbo.route_location_master (
    pk_location_id INT IDENTITY(1,1) PRIMARY KEY,
    company_id CHAR(36) NOT NULL,
    user_id CHAR(36) NOT NULL,         -- customer (old DEPT_ID)
    location_no NVARCHAR(30) NULL,
    location_name NVARCHAR(200) NOT NULL,
    location_name_alt NVARCHAR(200) NULL,
    latitude FLOAT NOT NULL,
    longitude FLOAT NOT NULL,
    fk_stop_type_id INT NOT NULL CONSTRAINT FK_route_location_master_stop_type REFERENCES dbo.route_stop_type_master(pk_stop_type_id),
    fk_state_id INT NULL,
    fk_district_id INT NULL,
    corners NVARCHAR(MAX) NULL,
    ref_distance DECIMAL(10,2) NULL,
    is_google_point BIT NOT NULL DEFAULT 0,
    is_verified BIT NOT NULL DEFAULT 0,
    capture_address NVARCHAR(500) NULL,
    is_active BIT NOT NULL DEFAULT 1,
    is_deleted BIT NOT NULL DEFAULT 0,
    CreatedBy CHAR(36) NOT NULL,
    CreatedDate DATETIMEOFFSET(7) NOT NULL DEFAULT SYSDATETIMEOFFSET(),
    UpdatedBy CHAR(36) NULL,
    UpdatedDate DATETIMEOFFSET(7) NULL,
    DeletedBy CHAR(36) NULL,
    DeletedDate DATETIMEOFFSET(7) NULL
);

IF OBJECT_ID(N'dbo.route_geofence_master', N'U') IS NULL
CREATE TABLE dbo.route_geofence_master (
    pk_geofence_id INT IDENTITY(1,1) PRIMARY KEY,
    company_id CHAR(36) NOT NULL,
    user_id CHAR(36) NOT NULL,
    fk_location_id INT NOT NULL CONSTRAINT FK_route_geofence_master_location REFERENCES dbo.route_location_master(pk_location_id),
    geofence_name NVARCHAR(200) NOT NULL,
    latitude FLOAT NOT NULL,
    longitude FLOAT NOT NULL,
    radius INT NULL,
    corners NVARCHAR(MAX) NOT NULL,
    is_active BIT NOT NULL DEFAULT 1,
    is_deleted BIT NOT NULL DEFAULT 0,
    CreatedBy CHAR(36) NOT NULL,
    CreatedDate DATETIMEOFFSET(7) NOT NULL DEFAULT SYSDATETIMEOFFSET(),
    UpdatedBy CHAR(36) NULL,
    UpdatedDate DATETIMEOFFSET(7) NULL,
    DeletedBy CHAR(36) NULL,
    DeletedDate DATETIMEOFFSET(7) NULL
);

IF OBJECT_ID(N'dbo.route_master', N'U') IS NULL
CREATE TABLE dbo.route_master (
    pk_route_id INT IDENTITY(1,1) PRIMARY KEY,
    company_id CHAR(36) NOT NULL,
    user_id CHAR(36) NOT NULL,
    route_no NVARCHAR(50) NOT NULL,
    route_name NVARCHAR(200) NOT NULL,
    route_group_no NVARCHAR(50) NULL,
    grade NVARCHAR(50) NULL,
    origin NVARCHAR(200) NULL,
    depot NVARCHAR(200) NULL,
    destination NVARCHAR(200) NULL,
    via NVARCHAR(300) NULL,
    night_halt NVARCHAR(200) NULL,
    origin_to_depot NVARCHAR(300) NULL,
    depot_to_origin NVARCHAR(300) NULL,
    route_color NVARCHAR(50) NULL,
    scheduled_km DECIMAL(10,2) NOT NULL DEFAULT 0,
    no_of_stops INT NOT NULL DEFAULT 0,
    direction NVARCHAR(10) NULL,
    round_trip INT NULL,
    is_active BIT NOT NULL DEFAULT 1,
    is_deleted BIT NOT NULL DEFAULT 0,
    CreatedBy CHAR(36) NOT NULL,
    CreatedDate DATETIMEOFFSET(7) NOT NULL DEFAULT SYSDATETIMEOFFSET(),
    UpdatedBy CHAR(36) NULL,
    UpdatedDate DATETIMEOFFSET(7) NULL,
    DeletedBy CHAR(36) NULL,
    DeletedDate DATETIMEOFFSET(7) NULL
);

IF OBJECT_ID(N'dbo.route_stop_mapping', N'U') IS NULL
CREATE TABLE dbo.route_stop_mapping (
    pk_route_stop_id INT IDENTITY(1,1) PRIMARY KEY,
    fk_route_id INT NOT NULL CONSTRAINT FK_route_stop_mapping_route REFERENCES dbo.route_master(pk_route_id),
    fk_location_id INT NOT NULL CONSTRAINT FK_route_stop_mapping_location REFERENCES dbo.route_location_master(pk_location_id),
    sequence_no INT NOT NULL,
    direction NVARCHAR(450) NOT NULL,
    direction_sn TINYINT NOT NULL,              -- 1 = UP, 2 = DOWN
    scheduled_km DECIMAL(10,2) NOT NULL DEFAULT 0,
    stop_time NVARCHAR(20) NULL,
    CreatedBy CHAR(36) NOT NULL,
    CreatedDate DATETIMEOFFSET(7) NOT NULL DEFAULT SYSDATETIMEOFFSET()
);

IF OBJECT_ID(N'dbo.route_fencing_master', N'U') IS NULL
CREATE TABLE dbo.route_fencing_master (
    pk_route_fence_id INT IDENTITY(1,1) PRIMARY KEY,
    company_id CHAR(36) NOT NULL,
    user_id CHAR(36) NOT NULL,
    fk_route_id INT NOT NULL CONSTRAINT FK_route_fencing_master_route REFERENCES dbo.route_master(pk_route_id),
    fence_name NVARCHAR(200) NULL,
    fencing_data NVARCHAR(MAX) NOT NULL,
    is_active BIT NOT NULL DEFAULT 1,
    is_deleted BIT NOT NULL DEFAULT 0,
    CreatedBy CHAR(36) NOT NULL,
    CreatedDate DATETIMEOFFSET(7) NOT NULL DEFAULT SYSDATETIMEOFFSET(),
    UpdatedBy CHAR(36) NULL,
    UpdatedDate DATETIMEOFFSET(7) NULL,
    DeletedBy CHAR(36) NULL,
    DeletedDate DATETIMEOFFSET(7) NULL
);

/* Indexes (names match the Sequelize models) */
IF NOT EXISTS (SELECT 1 FROM sys.indexes WHERE name = N'IX_route_location_master_customer' AND object_id = OBJECT_ID(N'dbo.route_location_master'))
    CREATE INDEX IX_route_location_master_customer ON dbo.route_location_master (company_id, user_id, is_deleted);
IF NOT EXISTS (SELECT 1 FROM sys.indexes WHERE name = N'IX_route_geofence_master_customer' AND object_id = OBJECT_ID(N'dbo.route_geofence_master'))
    CREATE INDEX IX_route_geofence_master_customer ON dbo.route_geofence_master (company_id, user_id, is_deleted);
IF NOT EXISTS (SELECT 1 FROM sys.indexes WHERE name = N'IX_route_geofence_master_location' AND object_id = OBJECT_ID(N'dbo.route_geofence_master'))
    CREATE INDEX IX_route_geofence_master_location ON dbo.route_geofence_master (fk_location_id);
IF NOT EXISTS (SELECT 1 FROM sys.indexes WHERE name = N'IX_route_master_customer_no' AND object_id = OBJECT_ID(N'dbo.route_master'))
    CREATE INDEX IX_route_master_customer_no ON dbo.route_master (company_id, user_id, route_no);
IF NOT EXISTS (SELECT 1 FROM sys.indexes WHERE name = N'IX_route_stop_mapping_route' AND object_id = OBJECT_ID(N'dbo.route_stop_mapping'))
    CREATE INDEX IX_route_stop_mapping_route ON dbo.route_stop_mapping (fk_route_id, direction_sn, sequence_no);
IF NOT EXISTS (SELECT 1 FROM sys.indexes WHERE name = N'IX_route_fencing_master_route' AND object_id = OBJECT_ID(N'dbo.route_fencing_master'))
    CREATE INDEX IX_route_fencing_master_route ON dbo.route_fencing_master (fk_route_id, is_deleted);

/* One live route number per customer, one live fence per route */
IF NOT EXISTS (SELECT 1 FROM sys.indexes WHERE name = N'UX_route_master_live_route_no' AND object_id = OBJECT_ID(N'dbo.route_master'))
    CREATE UNIQUE INDEX UX_route_master_live_route_no ON dbo.route_master (company_id, user_id, route_no) WHERE is_deleted = 0;
IF NOT EXISTS (SELECT 1 FROM sys.indexes WHERE name = N'UX_route_fencing_master_live_route' AND object_id = OBJECT_ID(N'dbo.route_fencing_master'))
    CREATE UNIQUE INDEX UX_route_fencing_master_live_route ON dbo.route_fencing_master (fk_route_id) WHERE is_deleted = 0;

/* Global stop types — same list as the SkyITMS "Stop Type" dropdown */
INSERT dbo.route_stop_type_master (company_id, stop_type_name)
SELECT NULL, v.name
FROM (VALUES (N'Custom Location'), (N'Depot'), (N'Loading Point'), (N'Route Stop'), (N'Unknown')) v(name)
WHERE NOT EXISTS (SELECT 1 FROM dbo.route_stop_type_master t WHERE t.company_id IS NULL AND t.stop_type_name = v.name);

COMMIT TRANSACTION;

SELECT pk_stop_type_id, stop_type_name FROM dbo.route_stop_type_master WHERE company_id IS NULL ORDER BY stop_type_name;
END TRY
BEGIN CATCH
    IF XACT_STATE() <> 0 ROLLBACK TRANSACTION;
    THROW;
END CATCH;
