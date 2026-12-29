-- Adds the money columns that an early version of models/billing/accountModel.js left out when the
-- server created the Account tables. Only adds missing columns, never drops anything; safe to run again.
SET NOCOUNT ON;
SET XACT_ABORT ON;
BEGIN TRANSACTION;

-- NOT NULL without a default works only while the tables are empty, which is the case before first use
IF COL_LENGTH('dbo.account_price', 'price') IS NULL
  ALTER TABLE dbo.account_price ADD price DECIMAL(18,2) NOT NULL;
IF COL_LENGTH('dbo.account_device_request', 'rate') IS NULL
  ALTER TABLE dbo.account_device_request ADD rate DECIMAL(18,2) NOT NULL;
IF COL_LENGTH('dbo.account_device_request', 'taxable') IS NULL
  ALTER TABLE dbo.account_device_request ADD taxable DECIMAL(18,2) NOT NULL;
IF COL_LENGTH('dbo.account_device_request', 'gst_amount') IS NULL
  ALTER TABLE dbo.account_device_request ADD gst_amount DECIMAL(18,2) NOT NULL;
IF COL_LENGTH('dbo.account_device_request', 'total') IS NULL
  ALTER TABLE dbo.account_device_request ADD total DECIMAL(18,2) NOT NULL;
IF COL_LENGTH('dbo.account_device_request', 'refunded') IS NULL
  ALTER TABLE dbo.account_device_request ADD refunded DECIMAL(18,2) NOT NULL DEFAULT 0;

COMMIT TRANSACTION;
