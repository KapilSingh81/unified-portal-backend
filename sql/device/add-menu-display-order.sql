IF COL_LENGTH(N'dbo.menu_master', N'display_order') IS NULL
    ALTER TABLE dbo.menu_master ADD display_order int NULL;
