SET XACT_ABORT ON;
IF DB_NAME() <> 'CentralAuth' THROW 50000, 'Expected CentralAuth', 1;

UPDATE target SET StateCode = COALESCE(target.StateCode, source.StateCode),
  VehicleStateCode = COALESCE(target.VehicleStateCode, source.VehicleStateCode)
FROM dbo.State_Master target
JOIN CentralVahanGPS.dbo.State_Master source ON source.StateName COLLATE DATABASE_DEFAULT = target.StateName;

INSERT dbo.State_Master (StateName, StateCode, VehicleStateCode, CreatedDate, UpdatedDate, IsDeleted)
SELECT s.StateName, s.StateCode, s.VehicleStateCode, s.CreatedDate, s.UpdatedDate, s.IsDeleted
FROM CentralVahanGPS.dbo.State_Master s
WHERE NOT EXISTS (SELECT 1 FROM dbo.State_Master t WITH (UPDLOCK,HOLDLOCK) WHERE t.StateName = s.StateName COLLATE DATABASE_DEFAULT);

SELECT s.StateId SourceId, MIN(t.StateId) TargetId, COUNT(*) Matches
INTO #FitmentStateMap
FROM CentralVahanGPS.dbo.State_Master s
JOIN dbo.State_Master t ON t.StateName = s.StateName COLLATE DATABASE_DEFAULT
GROUP BY s.StateId;
IF EXISTS (SELECT 1 FROM #FitmentStateMap WHERE Matches <> 1)
 OR (SELECT COUNT(*) FROM #FitmentStateMap) <> (SELECT COUNT(*) FROM CentralVahanGPS.dbo.State_Master)
 THROW 50001, 'State mapping is incomplete or ambiguous', 1;

IF EXISTS (SELECT 1 FROM dbo.RTO_Master WITH (TABLOCKX,HOLDLOCK)) THROW 50002, 'RTO destination must be empty for this initial import', 1;
SET IDENTITY_INSERT dbo.RTO_Master ON;
BEGIN TRY
  INSERT dbo.RTO_Master (RTOId,RTOCode,RTOName,CreatedDate,UpdatedDate,IsDeleted,pk_StateId)
  SELECT r.RTOId,r.RTOCode,r.RTOName,r.CreatedDate,r.UpdatedDate,r.IsDeleted,m.TargetId
  FROM CentralVahanGPS.dbo.RTO_Master r JOIN #FitmentStateMap m ON r.pk_StateId=m.SourceId;
END TRY BEGIN CATCH
  SET IDENTITY_INSERT dbo.RTO_Master OFF;
  THROW;
END CATCH;
SET IDENTITY_INSERT dbo.RTO_Master OFF;

IF EXISTS (SELECT 1 FROM dbo.district_master WITH (TABLOCKX,HOLDLOCK)) THROW 50003, 'City destination must be empty for this initial import', 1;
SET IDENTITY_INSERT dbo.district_master ON;
BEGIN TRY
  INSERT dbo.district_master (district_id,district_name,pk_state_id,status_id)
  SELECT d.district_id,d.district_name,m.TargetId,d.status_id
  FROM CentralVahanGPS.dbo.district_master d JOIN #FitmentStateMap m ON d.pk_state_id=m.SourceId;
END TRY BEGIN CATCH
  SET IDENTITY_INSERT dbo.district_master OFF;
  THROW;
END CATCH;
SET IDENTITY_INSERT dbo.district_master OFF;

IF (SELECT COUNT(*) FROM dbo.RTO_Master) <> (SELECT COUNT(*) FROM CentralVahanGPS.dbo.RTO_Master)
 OR (SELECT COUNT(*) FROM dbo.district_master) <> (SELECT COUNT(*) FROM CentralVahanGPS.dbo.district_master)
 THROW 50004, 'Location counts do not match', 1;

IF COL_LENGTH('dbo.menu_master','display_order') IS NULL
  ALTER TABLE dbo.menu_master ADD display_order int NULL;

EXEC sp_executesql N'
  UPDATE n SET display_order = ordering.rank
  FROM dbo.menu_master n JOIN dbo.module_master m ON m.id = n.module_id
  JOIN (VALUES (N''/portal/fitment/records'',1),(N''/portal/fitment/states'',2),
    (N''/portal/fitment/rtos'',3),(N''/portal/fitment/cities'',4)) ordering(url,rank) ON n.url = ordering.url
  WHERE m.name=N''Fitment Section'' AND m.status=1 AND m.is_deleted=0 AND n.status=1 AND n.is_deleted=0;
  IF @@ROWCOUNT <> 4 THROW 50005, ''Expected four active Fitment menus'', 1;';
