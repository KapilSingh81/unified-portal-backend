SET NOCOUNT ON;
SET XACT_ABORT ON;
IF DB_NAME()<>N'CentralAuth' THROW 50001,'Run this migration in CentralAuth.',1;
BEGIN TRY
  BEGIN TRANSACTION;
  DECLARE @map TABLE(module_name nvarchar(100),menu_name nvarchar(100),url nvarchar(260),PRIMARY KEY(module_name,menu_name));
  INSERT @map VALUES
    (N'Activation Section',N'Device Plan',N'/portal/activation/devices'),
    (N'Activation Section',N'Raw Data',N'/portal/activation/raw-data'),
    (N'Activation Section',N'Activation',N'/portal/activation/requests'),
    (N'Activation Section',N'Activation Report',N'/portal/activation/report'),
    (N'Activation Section',N'Plan Category Master',N'/portal/activation/plan-categories'),
    (N'Activation Section',N'Plan Sub Category Master',N'/portal/activation/plan-subcategories'),
    (N'Activation Section',N'Taisys Request',N'/portal/activation/taisys'),
    (N'Activation Section',N'SENSOROISE',N'/portal/activation/sensorise'),
    (N'Fitment Section',N'Fitment',N'/portal/fitment/records'),
    (N'Fitment Section',N'States Master',N'/portal/fitment/states'),
    (N'Fitment Section',N'RTO Master',N'/portal/fitment/rtos'),
    (N'Fitment Section',N'City Master',N'/portal/fitment/cities'),
    (N'Complain Section',N'My Complain',N'/portal/complaints/mine'),
    (N'Complain Section',N'Complain Master',N'/portal/complaints/master');
  IF EXISTS (
    SELECT x.module_name,x.menu_name FROM @map x
    LEFT JOIN dbo.module_master mo WITH(UPDLOCK,HOLDLOCK) ON mo.name=x.module_name AND mo.status=1 AND mo.is_deleted=0 AND mo.is_portal=0
    LEFT JOIN dbo.menu_master me WITH(UPDLOCK,HOLDLOCK) ON me.module_id=mo.id AND me.name=x.menu_name AND me.status=1 AND me.is_deleted=0
    GROUP BY x.module_name,x.menu_name HAVING COUNT(me.id)<>1
  ) THROW 50002,'An existing menu was missing or ambiguous.',1;
  UPDATE me SET url=x.url FROM dbo.menu_master me JOIN dbo.module_master mo ON mo.id=me.module_id
  JOIN @map x ON x.module_name=mo.name AND x.menu_name=me.name
  WHERE mo.status=1 AND mo.is_deleted=0 AND mo.is_portal=0 AND me.status=1 AND me.is_deleted=0
      AND ISNULL(me.url,N'')<>x.url;
  COMMIT TRANSACTION;
  SELECT x.module_name,x.menu_name,me.url FROM @map x JOIN dbo.module_master mo
    ON mo.name=x.module_name AND mo.is_deleted=0 AND mo.status=1 AND mo.is_portal=0
    JOIN dbo.menu_master me ON me.module_id=mo.id AND me.name=x.menu_name AND me.is_deleted=0 AND me.status=1
    ORDER BY x.module_name,x.menu_name;
END TRY
BEGIN CATCH
  IF XACT_STATE()<>0 ROLLBACK TRANSACTION;
  THROW;
END CATCH;

