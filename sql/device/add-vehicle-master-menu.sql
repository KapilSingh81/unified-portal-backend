-- Adds the "Vehicle Master" menu to Inventory Section (route /portal/inventory/vehicles).
-- Afterwards grant it to roles from Role Menu Permission (admins see it automatically).
SET NOCOUNT ON;
SET XACT_ABORT ON;

IF DB_NAME() <> N'CentralAuth'
    THROW 50001, 'Run this migration in CentralAuth.', 1;

BEGIN TRY
    BEGIN TRANSACTION;

    DECLARE @moduleId nvarchar(36), @moduleCount int;
    SELECT @moduleCount = COUNT(*)
    FROM dbo.module_master WITH (UPDLOCK, HOLDLOCK)
    WHERE name = N'Inventory Section' AND is_portal = 0 AND status = 1 AND is_deleted = 0;

    IF @moduleCount <> 1
        THROW 50002, 'Expected one active Inventory Section module.', 1;

    SELECT @moduleId = id FROM dbo.module_master
    WHERE name = N'Inventory Section' AND is_portal = 0 AND status = 1 AND is_deleted = 0;

    DECLARE @menuId nvarchar(36);
    SELECT @menuId = id FROM dbo.menu_master WITH (UPDLOCK, HOLDLOCK)
    WHERE module_id = @moduleId AND name = N'Vehicle Master' AND is_deleted = 0;

    IF @menuId IS NULL
    BEGIN
        SET @menuId = LOWER(CONVERT(nvarchar(36), NEWID()));
        INSERT dbo.menu_master (id, module_id, name, url, status, is_deleted)
        VALUES (@menuId, @moduleId, N'Vehicle Master', N'/portal/inventory/vehicles', 1, 0);
    END
    ELSE
        UPDATE dbo.menu_master SET module_id = @moduleId, url = N'/portal/inventory/vehicles', status = 1
        WHERE id = @menuId;

    IF COL_LENGTH(N'dbo.menu_master', N'display_order') IS NOT NULL
        EXEC sp_executesql
            N'UPDATE dbo.menu_master SET display_order = (
                SELECT ISNULL(MAX(display_order), 0) + 1 FROM dbo.menu_master
                WHERE module_id = @moduleId AND id <> @menuId AND is_deleted = 0
              ) WHERE id = @menuId AND display_order IS NULL;',
            N'@moduleId nvarchar(36), @menuId nvarchar(36)', @moduleId, @menuId;

    COMMIT TRANSACTION;

    SELECT m.name AS module_name, n.name AS menu_name, n.url, n.status
    FROM dbo.menu_master n
    JOIN dbo.module_master m ON m.id = n.module_id
    WHERE n.id = @menuId;
END TRY
BEGIN CATCH
    IF XACT_STATE() <> 0 ROLLBACK TRANSACTION;
    THROW;
END CATCH;
