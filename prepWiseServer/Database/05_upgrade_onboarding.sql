-- Only for a database that was created before the career chat (01 already includes this). Safe to run again.
-- Run 02_procedures.sql again after it.
USE PrepWiseLocal;
GO
IF COL_LENGTH('Users','OnboardingCompleted') IS NOT NULL SET NOEXEC ON;
GO
ALTER TABLE Users ADD OnboardingCompleted BIT NOT NULL DEFAULT 0;
-- the career chat (OnboardingController)
CREATE TABLE OnboardingSessions (
  SessionID INT IDENTITY PRIMARY KEY, UserID INT NOT NULL REFERENCES Users ON DELETE CASCADE, Status NVARCHAR(20) NOT NULL DEFAULT 'active', -- active / completed
  Experience NVARCHAR(10) NULL, StartedAt DATETIME2 NOT NULL DEFAULT GETDATE(), CompletedAt DATETIME2 NULL);
CREATE TABLE OnboardingMessages (
  MessageID INT IDENTITY PRIMARY KEY, SessionID INT NOT NULL REFERENCES OnboardingSessions ON DELETE CASCADE, Role NVARCHAR(10) NOT NULL, -- user / bot
  Text NVARCHAR(MAX) NOT NULL, SuggestedTitles NVARCHAR(MAX) NULL, CreatedAt DATETIME2 NOT NULL DEFAULT GETDATE()); -- SuggestedTitles: JSON
CREATE TABLE UserTargetTitles (
  UserID INT NOT NULL REFERENCES Users ON DELETE CASCADE, Title NVARCHAR(100) NOT NULL, CareerField NVARCHAR(150) NULL, Role NVARCHAR(150) NULL, -- CareerField, Role: from the app's lists
  Source NVARCHAR(10) NOT NULL, IsPrimary BIT NOT NULL, ConfirmedAt DATETIME2 NOT NULL DEFAULT GETDATE(), PRIMARY KEY (UserID, Title)); -- Source: bot / manual
GO
SET NOEXEC OFF;
GO
