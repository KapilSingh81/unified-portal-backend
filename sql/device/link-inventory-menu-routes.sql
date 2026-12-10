-- Link the nine existing Inventory menus to their Unified Portal pages.
SET NOCOUNT ON;
SET XACT_ABORT ON;

IF DB_NAME() <> N'CentralAuth'
    THROW 50001, 'Run this migration in CentralAuth.', 1;

BEGIN TRY
    BEGIN TRANSACTION;

    DECLARE @moduleCount int, @moduleId uniqueidentifier;
    SELECT @moduleCount=COUNT(*) FROM dbo.module_master WITH (UPDLOCK,HOLDLOCK)
    WHERE name=N'Inventory Section' AND is_portal=0 AND status=1 AND is_deleted=0;
    IF @moduleCount<>1 THROW 50002,'Expected one active Inventory Section module.',1;

    SELECT @moduleId=id FROM dbo.module_master
    WHERE name=N'Inventory Section' AND is_portal=0 AND status=1 AND is_deleted=0;

    DECLARE @links TABLE (name nvarchar(100) NOT NULL PRIMARY KEY, url nvarchar(256) NOT NULL);
    INSERT @links VALUES
    (N'Devices',N'/portal/inventory/devices'),
    (N'Upload Device',N'/portal/inventory/upload'),
    (N'Inventory',N'/portal/inventory/stock'),
    (N'Backend Master',N'/portal/inventory/backends'),
    (N'Product Type Master',N'/portal/inventory/product-types'),
    (N'Product Master',N'/portal/inventory/products'),
    (N'Device Make Master',N'/portal/inventory/device-makes'),
    (N'Device Make Model Master',N'/portal/inventory/device-models'),
    (N'Sim Profile Master',N'/portal/inventory/sim-profiles');

    IF EXISTS (
        SELECT l.name FROM @links l
        LEFT JOIN dbo.menu_master m ON m.module_id=@moduleId AND m.name=l.name
            AND m.status=1 AND m.is_deleted=0
        GROUP BY l.name HAVING COUNT(m.id)<>1
    )
        THROW 50003,'The existing Inventory menus do not match the live catalog.',1;

    UPDATE m SET url=l.url FROM dbo.menu_master m JOIN @links l ON l.name=m.name
    WHERE m.module_id=@moduleId AND m.status=1 AND m.is_deleted=0 AND ISNULL(m.url,N'')<>l.url;

    COMMIT TRANSACTION;

    SELECT m.name,m.url FROM dbo.menu_master m JOIN @links l ON l.name=m.name
    WHERE m.module_id=@moduleId AND m.status=1 AND m.is_deleted=0 ORDER BY m.name;
END TRY
BEGIN CATCH
    IF XACT_STATE()<>0 ROLLBACK TRANSACTION;
    THROW;
END CATCH;
