-- Only for a database that was created before the CV upload in the career chat (01 already includes this). Safe to run again.
-- Run it after 05_upgrade_onboarding.sql, and then run 02_procedures.sql again.
USE PrepWiseLocal;
GO
IF OBJECT_ID('UserCvData') IS NOT NULL SET NOEXEC ON;
GO
CREATE TABLE UserCvData ( -- what the user approved from their CV. The file itself is not kept
  UserID INT PRIMARY KEY REFERENCES Users ON DELETE CASCADE, FileName NVARCHAR(200) NOT NULL, ExtractedJson NVARCHAR(MAX) NOT NULL, ParsedAt DATETIME2 NOT NULL DEFAULT GETDATE());
CREATE TABLE UserSkills (UserID INT NOT NULL REFERENCES Users ON DELETE CASCADE, Skill NVARCHAR(100) NOT NULL, Source NVARCHAR(10) NOT NULL, PRIMARY KEY (UserID, Skill)); -- Source: cv
GO
SET NOEXEC OFF;
GO
