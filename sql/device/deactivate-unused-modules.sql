-- Deactivate unused portal modules and their menus, keeping only:
-- Activation Section, Archive, Fitment Section, Inventory Section, Tracking (plus System Setup).
SET NOCOUNT ON;
SET XACT_ABORT ON;

IF DB_NAME() <> N'CentralAuth'
    THROW 50001, 'Run this migration in CentralAuth.', 1;

BEGIN TRY
    BEGIN TRANSACTION;

    DECLARE @keepModules TABLE (name nvarchar(100) NOT NULL PRIMARY KEY);
    INSERT @keepModules (name) VALUES
        (N'Activation Section'),
        (N'Archive'),
        (N'Fitment Section'),
        (N'Inventory Section'),
        (N'Tracking');

    -- Verify all 5 modules to keep exist and are active
    IF (
        SELECT COUNT(*)
        FROM dbo.module_master m WITH (UPDLOCK, HOLDLOCK)
        JOIN @keepModules k ON k.name = m.name
        WHERE m.is_portal = 0 AND m.is_deleted = 0
    ) <> 5
        THROW 50002, 'One or more required modules to keep were missing or duplicated.', 1;

    -- Deactivate unused non-portal modules (Accounts, Complain Section, Search, Shipping Address, Whitelist, etc.)
    UPDATE m
    SET m.status = 0
    FROM dbo.module_master m
    WHERE m.is_portal = 0
      AND m.is_deleted = 0
      AND m.status = 1
      AND NOT EXISTS (SELECT 1 FROM @keepModules k WHERE k.name = m.name);

    -- Deactivate menus belonging to deactivated non-portal modules
    UPDATE me
    SET me.status = 0
    FROM dbo.menu_master me
    JOIN dbo.module_master mo ON mo.id = me.module_id
    WHERE mo.is_portal = 0
      AND mo.status = 0
      AND me.is_deleted = 0
      AND me.status = 1;

    COMMIT TRANSACTION;

    SELECT m.id, m.name, m.url, m.status, m.is_deleted
    FROM dbo.module_master m
    WHERE m.is_portal = 0 AND m.is_deleted = 0
    ORDER BY m.status DESC, m.name ASC;
END TRY
BEGIN CATCH
    IF XACT_STATE() <> 0 ROLLBACK TRANSACTION;
    THROW;
END CATCH;
