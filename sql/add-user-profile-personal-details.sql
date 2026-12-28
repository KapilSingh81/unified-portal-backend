/* Optional personal / KYC details of a user (User Master form). PAN uses the existing pan_no column. Safe to run again. */
IF COL_LENGTH('dbo.user_profile', 'aadhaar_no') IS NULL
    ALTER TABLE dbo.user_profile ADD aadhaar_no NVARCHAR(12) NULL;
IF COL_LENGTH('dbo.user_profile', 'date_of_birth') IS NULL
    ALTER TABLE dbo.user_profile ADD date_of_birth DATE NULL;
IF COL_LENGTH('dbo.user_profile', 'gender') IS NULL
    ALTER TABLE dbo.user_profile ADD gender NVARCHAR(10) NULL;
IF COL_LENGTH('dbo.user_profile', 'father_name') IS NULL
    ALTER TABLE dbo.user_profile ADD father_name NVARCHAR(150) NULL;
IF COL_LENGTH('dbo.user_profile', 'alternate_mobile') IS NULL
    ALTER TABLE dbo.user_profile ADD alternate_mobile NVARCHAR(20) NULL;
