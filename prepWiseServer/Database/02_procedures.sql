-- PrepWise local database: stored procedures used by DAL/*.cs. Safe to run again.
USE PrepWiseLocal;
GO
SET ANSI_NULLS ON; SET QUOTED_IDENTIFIER ON;
GO
-- ===== Users =====
CREATE OR ALTER PROCEDURE SetUserLists @UserID INT, @CareerField NVARCHAR(MAX), @Roles NVARCHAR(MAX), @Company NVARCHAR(MAX), @Language NVARCHAR(MAX) AS
BEGIN
  SET NOCOUNT ON; -- NULL = leave as is
  IF @CareerField IS NOT NULL BEGIN DELETE UserCareerFields WHERE UserID=@UserID;
    INSERT UserCareerFields SELECT DISTINCT @UserID, TRIM(value) FROM STRING_SPLIT(@CareerField, ',') WHERE TRIM(value) NOT IN ('','string'); END
  IF @Roles IS NOT NULL BEGIN DELETE UserRoles WHERE UserID=@UserID;
    INSERT UserRoles SELECT DISTINCT @UserID, TRIM(value) FROM STRING_SPLIT(@Roles, ',') WHERE TRIM(value) NOT IN ('','string'); END
  IF @Company IS NOT NULL BEGIN DELETE UserCompanies WHERE UserID=@UserID;
    INSERT UserCompanies SELECT DISTINCT @UserID, TRIM(value) FROM STRING_SPLIT(@Company, ',') WHERE TRIM(value) NOT IN ('','string'); END
  IF @Language IS NOT NULL BEGIN DELETE UserLanguages WHERE UserID=@UserID;
    INSERT UserLanguages SELECT DISTINCT @UserID, TRIM(value) FROM STRING_SPLIT(@Language, ',') WHERE TRIM(value) NOT IN ('','string'); END
END
GO
CREATE OR ALTER PROCEDURE SP_InsertNewUser @FirstName NVARCHAR(50), @LastName NVARCHAR(50), @Email NVARCHAR(200), @Password NVARCHAR(100),
  @Picture NVARCHAR(MAX)=NULL, @CareerField NVARCHAR(MAX)=NULL, @Roles NVARCHAR(MAX)=NULL, @Company NVARCHAR(MAX)=NULL, @Experience NVARCHAR(200)=NULL,
  @Language NVARCHAR(MAX)=NULL, @FacebookLink NVARCHAR(400)=NULL, @LinkedInLink NVARCHAR(400)=NULL, @IsMentor BIT=0,
  @MentoringType NVARCHAR(50)=NULL, @IsHr BIT=NULL, @Gender NVARCHAR(20)=NULL AS
BEGIN
  SET NOCOUNT ON; SET XACT_ABORT ON;
  IF EXISTS (SELECT 1 FROM Users WHERE Email=@Email) BEGIN SELECT -1; RETURN; END
  BEGIN TRAN;
  INSERT Users (FirstName,LastName,Email,Password,Picture,Experience,FacebookLink,LinkedInLink,IsMentor,MentoringType,IsHr,Gender)
  VALUES (@FirstName,@LastName,@Email,@Password,ISNULL(@Picture,'string'),@Experience,@FacebookLink,@LinkedInLink,@IsMentor,TRIM(@MentoringType),@IsHr,@Gender);
  DECLARE @id INT = SCOPE_IDENTITY();
  EXEC SetUserLists @id, @CareerField, @Roles, @Company, @Language;
  COMMIT;
  SELECT @id;
END
GO
CREATE OR ALTER PROCEDURE sp_UpdateUserProfile @UserID INT, @FirstName NVARCHAR(50)=NULL, @LastName NVARCHAR(50)=NULL, @Email NVARCHAR(200)=NULL, @Password NVARCHAR(100)=NULL,
  @CareerField NVARCHAR(MAX)=NULL, @Roles NVARCHAR(MAX)=NULL, @Company NVARCHAR(MAX)=NULL, @Experience NVARCHAR(200)=NULL, @Language NVARCHAR(MAX)=NULL,
  @FacebookLink NVARCHAR(400)=NULL, @LinkedInLink NVARCHAR(400)=NULL, @Picture NVARCHAR(MAX)=NULL, @IsMentor BIT=NULL,
  @MentoringType NVARCHAR(50)=NULL, @Gender NVARCHAR(20)=NULL, @IsHr BIT=NULL AS
BEGIN
  UPDATE Users SET FirstName=ISNULL(@FirstName,FirstName), LastName=ISNULL(@LastName,LastName), Email=ISNULL(@Email,Email), Password=ISNULL(@Password,Password),
    Experience=ISNULL(@Experience,Experience), FacebookLink=ISNULL(@FacebookLink,FacebookLink), LinkedInLink=ISNULL(@LinkedInLink,LinkedInLink), Picture=ISNULL(@Picture,Picture),
    MentoringType=ISNULL(TRIM(@MentoringType),MentoringType), Gender=ISNULL(@Gender,Gender), IsHr=ISNULL(@IsHr,IsHr) WHERE UserID=@UserID;
  IF @@ROWCOUNT>0 EXEC SetUserLists @UserID, @CareerField, @Roles, @Company, @Language;
END
GO
-- the server checks the password itself, against the hash
CREATE OR ALTER PROCEDURE SP_FindUserByEmail @Email NVARCHAR(200) AS
  SELECT * FROM Users WHERE Email=@Email;
GO
CREATE OR ALTER VIEW vUserDetails AS
  SELECT u.*,
    ISNULL((SELECT STRING_AGG(CAST(Name AS NVARCHAR(MAX)),', ') FROM UserCareerFields x WHERE x.UserID=u.UserID),'') CareerFieldNames,
    ISNULL((SELECT STRING_AGG(CAST(Name AS NVARCHAR(MAX)),', ') FROM UserRoles x WHERE x.UserID=u.UserID),'') RolesNames,
    ISNULL((SELECT STRING_AGG(CAST(Name AS NVARCHAR(MAX)),', ') FROM UserCompanies x WHERE x.UserID=u.UserID),'') CompaniesNames,
    ISNULL((SELECT STRING_AGG(CAST(Name AS NVARCHAR(MAX)),', ') FROM UserLanguages x WHERE x.UserID=u.UserID),'') LanguageNames
  FROM Users u;
GO
CREATE OR ALTER PROCEDURE sp_ReadUserDetails @UserID INT AS SELECT * FROM vUserDetails WHERE UserID=@UserID;
GO
CREATE OR ALTER PROCEDURE sp_ReadAllUserDetails AS SELECT * FROM vUserDetails ORDER BY UserID;
GO
CREATE OR ALTER PROCEDURE sp_DeleteUser @UserID INT AS
BEGIN
  SET XACT_ABORT ON; BEGIN TRAN;
  DELETE Journeys WHERE JobSeekerID=@UserID OR MentorID=@UserID;      -- cascades to sessions, tasks, feedback
  DELETE MatchHistory WHERE JobSeekerID=@UserID OR MentorID=@UserID;
  DELETE MatchingRequests WHERE JobSeekerID=@UserID;
  DELETE MentorOfferRegistrations WHERE UserID=@UserID;
  DELETE UserFiles WHERE UserID=@UserID;
  DELETE Users WHERE UserID=@UserID;
  COMMIT;
END
GO
CREATE OR ALTER PROCEDURE InsertUserTraits @UserID INT, @SocialStyle NVARCHAR(30), @GuidanceStyle NVARCHAR(30), @CommunicationStyle NVARCHAR(30), @LearningStyle NVARCHAR(30), @JobExperienceLevel NVARCHAR(30) AS
BEGIN
  UPDATE UserTraits SET SocialStyle=@SocialStyle, GuidanceStyle=@GuidanceStyle, CommunicationStyle=@CommunicationStyle, LearningStyle=@LearningStyle, JobExperienceLevel=@JobExperienceLevel WHERE UserID=@UserID;
  IF @@ROWCOUNT=0 INSERT UserTraits VALUES (@UserID,@SocialStyle,@GuidanceStyle,@CommunicationStyle,@LearningStyle,@JobExperienceLevel);
END
GO
CREATE OR ALTER PROCEDURE SP_GetUserTraitsByID @userID INT AS SELECT * FROM UserTraits WHERE UserID=@userID;
GO
CREATE OR ALTER PROCEDURE SP_mentorsCompanies AS
  SELECT DISTINCT uc.Name CompanyName, ISNULL(c.CompanyCode, LOWER(uc.Name)) CompanyCode
  FROM UserCompanies uc JOIN Users u ON u.UserID=uc.UserID AND u.IsMentor=1 LEFT JOIN Companies c ON c.CompanyName=uc.Name
  WHERE uc.Name<>'Other' ORDER BY CompanyName;
GO
-- ===== Files =====
CREATE OR ALTER PROCEDURE SP_InsertUserFile @UserID INT, @FileName NVARCHAR(400), @FilePath NVARCHAR(600), @IsDefault BIT, @FileType NVARCHAR(50)=NULL, @UploadedAt DATETIME2, @ApplicationID INT=NULL AS
BEGIN
  SET NOCOUNT ON;
  INSERT UserFiles (UserID,FileName,FilePath,IsDefault,FileType,UploadedAt) VALUES (@UserID,@FileName,@FilePath,@IsDefault,@FileType,@UploadedAt);
  DECLARE @id INT = SCOPE_IDENTITY();
  IF @ApplicationID IS NOT NULL INSERT ApplicationFiles VALUES (@ApplicationID,@id);
  SELECT @id;
END
GO
CREATE OR ALTER PROCEDURE SP_LinkFileToApplication @ApplicationID INT, @FileID INT, @WasInserted BIT OUTPUT AS
BEGIN
  SET @WasInserted=0;
  IF NOT EXISTS (SELECT 1 FROM ApplicationFiles WHERE ApplicationID=@ApplicationID AND FileID=@FileID)
  BEGIN INSERT ApplicationFiles VALUES (@ApplicationID,@FileID); SET @WasInserted=1; END
END
GO
CREATE OR ALTER PROCEDURE GetUserFiles @UserID INT, @ApplicationID INT=NULL AS
  SELECT f.FileID, f.FileName, f.UploadedAt, f.IsDefault, f.FilePath FROM UserFiles f
  WHERE f.UserID=@UserID AND f.IsHidden=0 AND (@ApplicationID IS NULL OR EXISTS (SELECT 1 FROM ApplicationFiles a WHERE a.FileID=f.FileID AND a.ApplicationID=@ApplicationID))
  ORDER BY f.UploadedAt DESC;
GO
CREATE OR ALTER PROCEDURE SP_DeleteUserFile @UserID INT, @FileID INT AS DELETE UserFiles WHERE UserID=@UserID AND FileID=@FileID;
GO
CREATE OR ALTER PROCEDURE SP_UnlinkFileFromApplication @ApplicationID INT, @FileID INT AS DELETE ApplicationFiles WHERE ApplicationID=@ApplicationID AND FileID=@FileID;
GO
CREATE OR ALTER PROCEDURE SP_LinkFileToSession @SessionID INT, @FileID INT, @UserID INT AS
  IF NOT EXISTS (SELECT 1 FROM SessionFiles WHERE SessionID=@SessionID AND FileID=@FileID) INSERT SessionFiles VALUES (@SessionID,@FileID,@UserID);
GO
CREATE OR ALTER PROCEDURE SP_GetSessionFiles @SessionID INT AS
  SELECT f.FileID, f.FileName, f.FilePath, f.FileType, s.UserID FROM SessionFiles s JOIN UserFiles f ON f.FileID=s.FileID WHERE s.SessionID=@SessionID;
GO
CREATE OR ALTER PROCEDURE SP_RemoveFileFromSession @SessionID INT, @FileID INT AS DELETE SessionFiles WHERE SessionID=@SessionID AND FileID=@FileID;
GO
-- ===== Applications =====
CREATE OR ALTER PROCEDURE SP_InsertNewApplication @UserID INT, @CompanyName NVARCHAR(200)=NULL, @Title NVARCHAR(200)=NULL, @Location NVARCHAR(200)=NULL, @URL NVARCHAR(MAX)=NULL,
  @CompanySummary NVARCHAR(MAX)=NULL, @JobDescription NVARCHAR(MAX)=NULL, @Notes NVARCHAR(MAX)=NULL, @JobType NVARCHAR(50)=NULL, @CreatedAt DATETIME2=NULL,
  @IsHybrid BIT=0, @IsRemote BIT=0, @ApplicationStatus NVARCHAR(50)=NULL,
  @ContactName NVARCHAR(100)=NULL, @ContactEmail NVARCHAR(200)=NULL, @ContactPhone NVARCHAR(50)=NULL, @ContactNotes NVARCHAR(MAX)=NULL AS
BEGIN
  SET NOCOUNT ON;
  INSERT Applications (UserID,CompanyName,Title,Location,URL,CompanySummary,JobDescription,Notes,JobType,CreatedAt,IsHybrid,IsRemote,ApplicationStatus)
  VALUES (@UserID,@CompanyName,@Title,@Location,@URL,@CompanySummary,@JobDescription,@Notes,@JobType,ISNULL(@CreatedAt,GETDATE()),@IsHybrid,@IsRemote,@ApplicationStatus);
  DECLARE @id INT = SCOPE_IDENTITY();
  IF CONCAT(@ContactName,@ContactEmail,@ContactPhone,@ContactNotes)<>'' INSERT Contacts VALUES (@id,@ContactName,@ContactEmail,@ContactPhone,@ContactNotes);
  SELECT @id;
END
GO
CREATE OR ALTER PROCEDURE SP_ReadAllApplications AS SELECT * FROM Applications ORDER BY ApplicationID;
GO
CREATE OR ALTER PROCEDURE SP_GetUserApplicationsById @UserId INT, @ShowArchived BIT=0 AS
  SELECT a.*, c.ContactID, c.ContactName, c.ContactEmail, c.ContactPhone, c.ContactNotes
  FROM Applications a LEFT JOIN Contacts c ON c.ApplicationID=a.ApplicationID WHERE a.UserID=@UserId AND a.IsArchived=@ShowArchived ORDER BY a.CreatedAt DESC, a.ApplicationID DESC, c.ContactID;
GO
CREATE OR ALTER PROCEDURE SP_GetByApplicationId @UserID INT, @ApplicationID INT AS
  SELECT a.*, c.ContactID, c.ContactName, c.ContactEmail, c.ContactPhone, c.ContactNotes
  FROM Applications a LEFT JOIN Contacts c ON c.ApplicationID=a.ApplicationID WHERE a.UserID=@UserID AND a.ApplicationID=@ApplicationID ORDER BY c.ContactID;
GO
CREATE OR ALTER PROCEDURE SP_UpdateApplicationByUser @ApplicationID INT, @UserID INT, @CompanyName NVARCHAR(200)=NULL, @Title NVARCHAR(200)=NULL, @Location NVARCHAR(200)=NULL, @URL NVARCHAR(MAX)=NULL,
  @CompanySummary NVARCHAR(MAX)=NULL, @JobDescription NVARCHAR(MAX)=NULL, @Notes NVARCHAR(MAX)=NULL, @JobType NVARCHAR(50)=NULL, @IsHybrid BIT=NULL, @IsRemote BIT=NULL, @ApplicationStatus NVARCHAR(50)=NULL AS
BEGIN
  SET NOCOUNT ON;
  UPDATE Applications SET CompanyName=ISNULL(@CompanyName,CompanyName), Title=ISNULL(@Title,Title), Location=ISNULL(@Location,Location), URL=ISNULL(@URL,URL), CompanySummary=ISNULL(@CompanySummary,CompanySummary),
    JobDescription=ISNULL(@JobDescription,JobDescription), Notes=ISNULL(@Notes,Notes), JobType=ISNULL(@JobType,JobType), IsHybrid=ISNULL(@IsHybrid,IsHybrid), IsRemote=ISNULL(@IsRemote,IsRemote),
    ApplicationStatus=ISNULL(@ApplicationStatus,ApplicationStatus) WHERE ApplicationID=@ApplicationID AND UserID=@UserID;
  SELECT CASE WHEN @@ROWCOUNT>0 THEN 1 ELSE 0 END;
END
GO
CREATE OR ALTER PROCEDURE SP_UpdateApplicationStatus @ApplicationID INT, @UserID INT, @ApplicationStatus NVARCHAR(50) AS UPDATE Applications SET ApplicationStatus=@ApplicationStatus WHERE ApplicationID=@ApplicationID AND UserID=@UserID;
GO
-- "delete" moves the application to the archive (the app offers to restore it)
CREATE OR ALTER PROCEDURE SP_DeleteApplicationByUser @ApplicationID INT, @UserID INT AS UPDATE Applications SET IsArchived=1 WHERE ApplicationID=@ApplicationID AND UserID=@UserID;
GO
CREATE OR ALTER PROCEDURE SP_UnarchiveApplicationByUser @ApplicationID INT, @UserID INT AS UPDATE Applications SET IsArchived=0 WHERE ApplicationID=@ApplicationID AND UserID=@UserID;
GO
CREATE OR ALTER PROCEDURE SP_GetContactsByApplication @UserID INT, @ApplicationID INT AS
  SELECT c.* FROM Contacts c JOIN Applications a ON a.ApplicationID=c.ApplicationID WHERE a.UserID=@UserID AND a.ApplicationID=@ApplicationID ORDER BY c.ContactID;
GO
CREATE OR ALTER PROCEDURE SP_AddContactToApplication @UserID INT, @ApplicationID INT, @ContactName NVARCHAR(100)=NULL, @ContactEmail NVARCHAR(200)=NULL, @ContactPhone NVARCHAR(50)=NULL, @ContactNotes NVARCHAR(MAX)=NULL AS
BEGIN
  SET NOCOUNT ON;
  IF NOT EXISTS (SELECT 1 FROM Applications WHERE ApplicationID=@ApplicationID AND UserID=@UserID) THROW 50001, 'Application not found for this user.', 1;
  INSERT Contacts VALUES (@ApplicationID,@ContactName,@ContactEmail,@ContactPhone,@ContactNotes);
  SELECT CAST(SCOPE_IDENTITY() AS INT);
END
GO
CREATE OR ALTER PROCEDURE SP_UpdateContact @UserID INT, @ApplicationID INT, @ContactID INT, @ContactName NVARCHAR(100)=NULL, @ContactEmail NVARCHAR(200)=NULL, @ContactPhone NVARCHAR(50)=NULL, @ContactNotes NVARCHAR(MAX)=NULL AS
  UPDATE c SET ContactName=ISNULL(@ContactName,c.ContactName), ContactEmail=ISNULL(@ContactEmail,c.ContactEmail), ContactPhone=ISNULL(@ContactPhone,c.ContactPhone), ContactNotes=ISNULL(@ContactNotes,c.ContactNotes)
  FROM Contacts c JOIN Applications a ON a.ApplicationID=c.ApplicationID WHERE c.ContactID=@ContactID AND a.ApplicationID=@ApplicationID AND a.UserID=@UserID;
GO
CREATE OR ALTER PROCEDURE SP_RemoveContactFromApplication @UserID INT, @ApplicationID INT, @ContactID INT AS
  DELETE c FROM Contacts c JOIN Applications a ON a.ApplicationID=c.ApplicationID WHERE c.ContactID=@ContactID AND a.ApplicationID=@ApplicationID AND a.UserID=@UserID;
GO
-- ===== Matching =====
CREATE OR ALTER PROCEDURE SP_GetMatchingWeights AS
  SELECT w.ParameterName, w.Weight FROM MatchingWeights w JOIN MatchingWeightVersions v ON v.WeightVersionID=w.WeightVersionID WHERE v.IsActiveVersion=1;
GO
CREATE OR ALTER PROCEDURE SP_GetAvailableMentors @MentorRole BIT, @GuidanceType NVARCHAR(30), @JobSeekerID INT AS
  SELECT d.*, d.CompaniesNames Companies, d.CareerFieldNames CareerFields, d.RolesNames Roles, d.LanguageNames Languages,
    (SELECT MAX(OfferID) FROM MentorOffer o WHERE o.MentorUserID=d.UserID) OfferID,
    (SELECT COUNT(*) FROM Journeys j WHERE j.MentorID=d.UserID) MatchCount,
    t.SocialStyle, t.GuidanceStyle, t.CommunicationStyle, t.LearningStyle, t.JobExperienceLevel
  FROM vUserDetails d LEFT JOIN UserTraits t ON t.UserID=d.UserID
  WHERE d.IsMentor=1 AND ISNULL(d.IsHr,0)=@MentorRole
    AND (@GuidanceType='both' AND d.MentoringType='All-in-One' OR @GuidanceType='journey' AND d.MentoringType IN ('Journey','All-in-One') OR @GuidanceType='session' AND d.MentoringType IN ('One-time Session','All-in-One'))
    AND NOT EXISTS (SELECT 1 FROM Journeys j WHERE j.MentorID=d.UserID AND j.JobSeekerID=@JobSeekerID);
GO
CREATE OR ALTER PROCEDURE SP_InsertMatchingRequest @JobSeekerID INT, @GenderPreference NVARCHAR(30)=NULL, @MentorRoleRequired BIT, @GuidanceType NVARCHAR(30)=NULL, @LanguageImportant BIT, @GenderImportant BIT, @CompanyImportant BIT,
  @MentorLanguages NVARCHAR(MAX)='', @MentorCompanies NVARCHAR(MAX)='', @SocialStyle NVARCHAR(30), @GuidanceStyle NVARCHAR(30), @CommunicationStyle NVARCHAR(30), @LearningStyle NVARCHAR(30), @JobExperienceLevel NVARCHAR(30) AS
BEGIN
  SET NOCOUNT ON;
  INSERT MatchingRequests (JobSeekerID,GenderPreference,MentorRoleRequired,GuidanceType,LanguageImportant,GenderImportant,CompanyImportant,MentorLanguages,MentorCompanies,SocialStyle,GuidanceStyle,CommunicationStyle,LearningStyle,JobExperienceLevel)
  VALUES (@JobSeekerID,@GenderPreference,@MentorRoleRequired,@GuidanceType,@LanguageImportant,@GenderImportant,@CompanyImportant,@MentorLanguages,@MentorCompanies,@SocialStyle,@GuidanceStyle,@CommunicationStyle,@LearningStyle,@JobExperienceLevel);
  SELECT CAST(SCOPE_IDENTITY() AS INT);
END
GO
CREATE OR ALTER PROCEDURE SP_InsertMatchHistory @JobSeekerID INT, @MentorID INT, @ScoreAtMatch FLOAT, @PositionInResults INT, @GuidanceType NVARCHAR(30)=NULL, @MatchingRequestID INT AS
  INSERT MatchHistory (JobSeekerID,MentorID,ScoreAtMatch,PositionInResults,GuidanceType,MatchingRequestID) VALUES (@JobSeekerID,@MentorID,@ScoreAtMatch,@PositionInResults,@GuidanceType,@MatchingRequestID);
GO
CREATE OR ALTER PROCEDURE SP_ConfirmMentorSelection @JobSeekerID INT, @MentorID INT, @MatchID INT OUTPUT AS
BEGIN
  SET @MatchID = ISNULL((SELECT TOP 1 MatchID FROM MatchHistory WHERE JobSeekerID=@JobSeekerID AND MentorID=@MentorID ORDER BY MatchID DESC),0);
  IF @MatchID=0 RETURN;
  UPDATE MatchHistory SET IsSelected=1 WHERE MatchID=@MatchID;
  IF NOT EXISTS (SELECT 1 FROM Journeys WHERE JobSeekerID=@JobSeekerID AND MentorID=@MentorID) INSERT Journeys (MatchID,JobSeekerID,MentorID) VALUES (@MatchID,@JobSeekerID,@MentorID);
END
GO
CREATE OR ALTER PROCEDURE sp_AllUserMatches @UserID INT, @UserType NVARCHAR(20) AS
  SELECT j.JourneyID, j.MatchID, j.JobSeekerID, j.MentorID, j.IsSingleSession, u.FirstName, u.LastName, u.Email, u.Picture
  FROM Journeys j JOIN Users u ON u.UserID = CASE WHEN @UserType='mentor' THEN j.JobSeekerID ELSE j.MentorID END
  WHERE (@UserType='mentor' AND j.MentorID=@UserID) OR (@UserType='jobSeeker' AND j.JobSeekerID=@UserID) ORDER BY j.JourneyID DESC;
GO
-- one row per suggested mentor; Success = the job seeker chose that mentor
CREATE OR ALTER PROCEDURE SP_GetMatchingFeatureData AS
  SELECT h.MatchID, h.JobSeekerID, h.MentorID,
    IIF(EXISTS (SELECT 1 FROM UserLanguages l JOIN STRING_SPLIT(r.MentorLanguages,',') s ON TRIM(s.value)=l.Name WHERE l.UserID=h.MentorID),1,0) LanguageMatch,
    IIF(m.Gender=r.GenderPreference,1,0) GenderMatch,
    IIF(EXISTS (SELECT 1 FROM UserCompanies c JOIN STRING_SPLIT(r.MentorCompanies,',') s ON TRIM(s.value)=c.Name WHERE c.UserID=h.MentorID),1,0) CompanyMatch,
    IIF(EXISTS (SELECT 1 FROM UserCareerFields a JOIN UserCareerFields b ON a.Name=b.Name WHERE a.UserID=h.MentorID AND b.UserID=h.JobSeekerID),1,0) CareerFieldMatch,
    IIF(EXISTS (SELECT 1 FROM UserRoles a JOIN UserRoles b ON a.Name=b.Name WHERE a.UserID=h.MentorID AND b.UserID=h.JobSeekerID),1,0) RoleMatch,
    IIF(t.SocialStyle=r.SocialStyle,1,0) SocialStyleMatch, IIF(t.GuidanceStyle=r.GuidanceStyle,1,0) GuidanceStyleMatch,
    IIF(t.CommunicationStyle=r.CommunicationStyle,1,0) CommunicationStyleMatch, IIF(t.LearningStyle=r.LearningStyle,1,0) LearningStyleMatch,
    IIF(t.JobExperienceLevel=r.JobExperienceLevel,1,0) ExperienceLevelMatch,
    CAST(r.LanguageImportant AS INT) LanguageImportant, CAST(r.GenderImportant AS INT) GenderImportant, CAST(r.CompanyImportant AS INT) CompanyImportant,
    CAST(h.IsSelected AS INT) Success
  FROM MatchHistory h JOIN MatchingRequests r ON r.MatchingRequestID=h.MatchingRequestID JOIN Users m ON m.UserID=h.MentorID LEFT JOIN UserTraits t ON t.UserID=h.MentorID;
GO
CREATE OR ALTER PROCEDURE SetActiveWeightVersion @WeightVersionID INT AS
BEGIN -- weights must be imported first, otherwise matching would run with no weights
  IF NOT EXISTS (SELECT 1 FROM MatchingWeights WHERE WeightVersionID=@WeightVersionID) THROW 50002, 'Import the weights of this version first.', 1;
  UPDATE MatchingWeightVersions SET IsActiveVersion=IIF(WeightVersionID=@WeightVersionID,1,0);
END
GO
CREATE OR ALTER PROCEDURE SP_ImportWeightsForVersion @WeightVersionID INT, @ParameterName NVARCHAR(50), @WeightValue FLOAT AS INSERT MatchingWeights VALUES (@WeightVersionID,@ParameterName,@WeightValue);
GO
CREATE OR ALTER PROCEDURE sp_InsertMatchingWeightVersion AS BEGIN SET NOCOUNT ON; INSERT MatchingWeightVersions DEFAULT VALUES; SELECT CAST(SCOPE_IDENTITY() AS INT); END
GO
-- ===== Sessions =====
CREATE OR ALTER PROCEDURE SP_InsertSession @JourneyID INT, @ScheduledAt DATETIME2=NULL, @Status NVARCHAR(30)='scheduled', @Notes NVARCHAR(MAX)=NULL, @MeetingUrl NVARCHAR(MAX)=NULL AS
BEGIN SET NOCOUNT ON; INSERT Sessions (JourneyID,ScheduledAt,Status,Notes,MeetingUrl) VALUES (@JourneyID,@ScheduledAt,@Status,@Notes,@MeetingUrl); SELECT CAST(SCOPE_IDENTITY() AS INT); END
GO
CREATE OR ALTER PROCEDURE SP_MarkJourneyAsMultipleSessions @JourneyID INT AS UPDATE Journeys SET IsSingleSession=0 WHERE JourneyID=@JourneyID;
GO
CREATE OR ALTER PROCEDURE SP_GetSessionsByUserId @jobseekerID INT, @mentorID INT AS
  SELECT s.* FROM Sessions s JOIN Journeys j ON j.JourneyID=s.JourneyID WHERE j.JobSeekerID=@jobseekerID AND j.MentorID=@mentorID AND s.IsArchived=0 AND s.Status<>'rejected' ORDER BY s.SessionID;
GO
CREATE OR ALTER PROCEDURE SP_GetPendingSessionsForMentor @mentorId INT AS
  SELECT s.*, j.JobSeekerID, u.FirstName, u.LastName, u.Picture FROM Sessions s JOIN Journeys j ON j.JourneyID=s.JourneyID JOIN Users u ON u.UserID=j.JobSeekerID
  WHERE j.MentorID=@mentorId AND s.Status='pending' AND s.IsArchived=0 ORDER BY s.SessionID;
GO
CREATE OR ALTER PROCEDURE sp_GetUpcomingSessionsForMentor @MentorID INT AS
  SELECT s.*, j.JobSeekerID, u.FirstName, u.LastName, u.Picture FROM Sessions s JOIN Journeys j ON j.JourneyID=s.JourneyID JOIN Users u ON u.UserID=j.JobSeekerID
  WHERE j.MentorID=@MentorID AND s.ScheduledAt>=GETUTCDATE() AND s.Status NOT IN ('pending','rejected') AND s.IsArchived=0 ORDER BY s.ScheduledAt;
GO
CREATE OR ALTER PROCEDURE SP_CheckIfPendingSessionExists @JourneyID INT AS SELECT COUNT(*) FROM Sessions WHERE JourneyID=@JourneyID AND Status='pending' AND IsArchived=0;
GO
CREATE OR ALTER PROCEDURE sp_UpdateSessionStatus @SessionID INT, @Status NVARCHAR(30) AS BEGIN UPDATE Sessions SET Status=@Status WHERE SessionID=@SessionID; RETURN @@ROWCOUNT; END
GO
CREATE OR ALTER PROCEDURE SP_GetSessionById @SessionID INT AS SELECT * FROM Sessions WHERE SessionID=@SessionID;
GO
CREATE OR ALTER PROCEDURE SP_UpdateSession @SessionID INT, @ScheduledAt DATETIME2=NULL, @Status NVARCHAR(30), @MeetingUrl NVARCHAR(MAX)=NULL, @Notes NVARCHAR(MAX)=NULL AS
  UPDATE Sessions SET ScheduledAt=@ScheduledAt, Status=@Status, MeetingUrl=@MeetingUrl, Notes=@Notes WHERE SessionID=@SessionID;
GO
CREATE OR ALTER PROCEDURE sp_ArchiveSession @SessionID INT AS UPDATE Sessions SET IsArchived=1 WHERE SessionID=@SessionID;
GO
CREATE OR ALTER PROCEDURE SP_GetSessionFeedback @SessionID INT, @UserID INT AS SELECT Rating, Comment FROM SessionFeedback WHERE SessionID=@SessionID AND SubmittedBy=@UserID;
GO
CREATE OR ALTER PROCEDURE SP_UpdateOrInsertSessionFeedback @SessionID INT, @SubmittedBy INT, @Rating FLOAT, @Comment NVARCHAR(MAX)=NULL AS
BEGIN
  IF NOT EXISTS (SELECT 1 FROM Sessions s JOIN Journeys j ON j.JourneyID=s.JourneyID WHERE s.SessionID=@SessionID AND @SubmittedBy IN (j.JobSeekerID,j.MentorID)) THROW 50003, 'User is not authorized for this session.', 1;
  UPDATE SessionFeedback SET Rating=@Rating, Comment=@Comment WHERE SessionID=@SessionID AND SubmittedBy=@SubmittedBy;
  IF @@ROWCOUNT=0 INSERT SessionFeedback VALUES (@SessionID,@SubmittedBy,@Rating,@Comment);
END
GO
CREATE OR ALTER PROCEDURE SP_InsertTask @SessionID INT, @Title NVARCHAR(200), @Description NVARCHAR(MAX)=NULL, @JobSeekerID INT AS
BEGIN SET NOCOUNT ON; INSERT Tasks (SessionID,Title,Description,JobSeekerID) VALUES (@SessionID,@Title,@Description,@JobSeekerID); SELECT CAST(SCOPE_IDENTITY() AS INT); END
GO
CREATE OR ALTER PROCEDURE SP_GetTasksBySession @SessionID INT AS SELECT * FROM Tasks WHERE SessionID=@SessionID AND IsArchived=0 ORDER BY TaskID;
GO
CREATE OR ALTER PROCEDURE SP_UpdateTask @TaskID INT, @Title NVARCHAR(200), @Description NVARCHAR(MAX)=NULL AS UPDATE Tasks SET Title=@Title, Description=@Description WHERE TaskID=@TaskID;
GO
CREATE OR ALTER PROCEDURE SP_DeleteTask @TaskID INT AS DELETE Tasks WHERE TaskID=@TaskID;
GO
CREATE OR ALTER PROCEDURE SP_UpsertTaskCompletion @TaskID INT, @JobSeekerID INT, @IsCompleted BIT AS
BEGIN
  UPDATE TaskCompletion SET IsCompleted=@IsCompleted WHERE TaskID=@TaskID AND JobSeekerID=@JobSeekerID;
  IF @@ROWCOUNT=0 INSERT TaskCompletion VALUES (@TaskID,@JobSeekerID,@IsCompleted);
END
GO
CREATE OR ALTER PROCEDURE SP_GetCompletedTasksForSession @SessionID INT, @JobSeekerID INT AS
  SELECT t.TaskID FROM Tasks t JOIN TaskCompletion c ON c.TaskID=t.TaskID WHERE t.SessionID=@SessionID AND c.JobSeekerID=@JobSeekerID AND c.IsCompleted=1;
GO
CREATE OR ALTER PROCEDURE sp_GetTaskProgressForJobSeeker @JobSeekerID INT AS
  SELECT COUNT(*) TotalTasks, COUNT(c.TaskID) CompletedTasks FROM Tasks t JOIN Sessions s ON s.SessionID=t.SessionID AND s.IsArchived=0
  LEFT JOIN TaskCompletion c ON c.TaskID=t.TaskID AND c.JobSeekerID=@JobSeekerID AND c.IsCompleted=1 WHERE t.JobSeekerID=@JobSeekerID AND t.IsArchived=0;
GO
-- ===== Mentor offers =====
CREATE OR ALTER VIEW vMentorOffer AS
  SELECT o.OfferID, o.MentorUserID, o.Title, ISNULL(o.Description,'') Description, o.OfferType, o.DateTime, o.DurationMinutes, o.MaxParticipants,
    (SELECT COUNT(*) FROM MentorOfferRegistrations r WHERE r.OfferID=o.OfferID) CurrentParticipants, ISNULL(o.Location,'') Location, o.IsOnline,
    ISNULL(o.MeetingLink,'') MeetingLink, o.Status, o.CreatedAt,
    ISNULL((SELECT STRING_AGG(CAST(CareerFieldID AS VARCHAR(10)),',') FROM MentorOfferCareerFields f WHERE f.OfferID=o.OfferID),'0') CareerFieldIDs
  FROM MentorOffer o;
GO
CREATE OR ALTER PROCEDURE SP_InsertMentorOffer @MentorUserID INT, @Title NVARCHAR(200), @Description NVARCHAR(MAX)=NULL, @OfferType NVARCHAR(50)='Group', @DateTime DATETIME2, @DurationMinutes INT, @MaxParticipants INT, @IsOnline BIT,
  @Location NVARCHAR(400)=NULL, @MeetingLink NVARCHAR(600)=NULL, @CareerFieldIDs NVARCHAR(MAX)='' AS
BEGIN
  SET NOCOUNT ON;
  INSERT MentorOffer (MentorUserID,Title,Description,OfferType,DateTime,DurationMinutes,MaxParticipants,IsOnline,Location,MeetingLink) VALUES (@MentorUserID,@Title,@Description,@OfferType,@DateTime,@DurationMinutes,@MaxParticipants,@IsOnline,@Location,@MeetingLink);
  DECLARE @id INT = SCOPE_IDENTITY();
  INSERT MentorOfferCareerFields SELECT DISTINCT @id, c.CareerFieldID FROM STRING_SPLIT(@CareerFieldIDs,',') s JOIN CareerFields c ON c.CareerFieldID=TRY_CAST(s.value AS INT);
  SELECT @id NewOfferID;
END
GO
CREATE OR ALTER PROCEDURE SP_UpdateMentorOffer @OfferID INT, @Title NVARCHAR(200), @Description NVARCHAR(MAX)=NULL, @OfferType NVARCHAR(50)='Group', @DateTime DATETIME2, @DurationMinutes INT, @MaxParticipants INT, @IsOnline BIT,
  @Location NVARCHAR(400)=NULL, @MeetingLink NVARCHAR(600)=NULL, @CareerFieldIDs NVARCHAR(MAX)='' AS
BEGIN
  UPDATE MentorOffer SET Title=@Title, Description=@Description, OfferType=@OfferType, DateTime=@DateTime, DurationMinutes=@DurationMinutes, MaxParticipants=@MaxParticipants, IsOnline=@IsOnline, Location=@Location, MeetingLink=@MeetingLink,
    Status=IIF(@DateTime>GETDATE(),'Active',Status) WHERE OfferID=@OfferID;
  DELETE MentorOfferCareerFields WHERE OfferID=@OfferID;
  INSERT MentorOfferCareerFields SELECT DISTINCT @OfferID, c.CareerFieldID FROM STRING_SPLIT(@CareerFieldIDs,',') s JOIN CareerFields c ON c.CareerFieldID=TRY_CAST(s.value AS INT);
END
GO
CREATE OR ALTER PROCEDURE SP_DeleteMentorOffer @OfferID INT AS DELETE MentorOffer WHERE OfferID=@OfferID;
GO
CREATE OR ALTER PROCEDURE SP_GetMentorOffers @MentorUserID INT=NULL AS SELECT * FROM vMentorOffer WHERE @MentorUserID IS NULL OR MentorUserID=@MentorUserID ORDER BY DateTime;
GO
CREATE OR ALTER PROCEDURE SP_GetMentorOfferById @OfferID INT AS SELECT * FROM vMentorOffer WHERE OfferID=@OfferID;
GO
CREATE OR ALTER PROCEDURE SP_GetMentorOffersForUserByCareers @UserID INT AS
  SELECT v.* FROM vMentorOffer v WHERE v.Status='Active' AND v.DateTime>=GETDATE() AND EXISTS (
    SELECT 1 FROM MentorOfferCareerFields f JOIN CareerFields c ON c.CareerFieldID=f.CareerFieldID JOIN UserCareerFields u ON u.Name=c.Name WHERE f.OfferID=v.OfferID AND u.UserID=@UserID) ORDER BY v.DateTime;
GO
CREATE OR ALTER PROCEDURE SP_RegisterUserToOffer @OfferID INT, @UserID INT, @Success BIT OUTPUT AS
BEGIN
  SET @Success=0;
  INSERT MentorOfferRegistrations (OfferID,UserID) SELECT v.OfferID, @UserID FROM vMentorOffer v
  WHERE v.OfferID=@OfferID AND v.CurrentParticipants<v.MaxParticipants AND NOT EXISTS (SELECT 1 FROM MentorOfferRegistrations r WHERE r.OfferID=@OfferID AND r.UserID=@UserID);
  IF @@ROWCOUNT=1 SET @Success=1;
END
GO
CREATE OR ALTER PROCEDURE SP_UnregisterFromMentorOffer @UserID INT, @OfferID INT AS
BEGIN SET NOCOUNT ON; DELETE MentorOfferRegistrations WHERE OfferID=@OfferID AND UserID=@UserID; SELECT IIF(@@ROWCOUNT>0,1,0) Result; END
GO
CREATE OR ALTER PROCEDURE SP_GetMyRegistrations @UserID INT AS
  SELECT v.OfferID, v.Title OfferTitle, v.DateTime OfferDateTime, u.FirstName+' '+u.LastName MentorName, v.MeetingLink, v.CurrentParticipants, v.MaxParticipants, v.IsOnline, v.Location, v.CareerFieldIDs
  FROM MentorOfferRegistrations r JOIN vMentorOffer v ON v.OfferID=r.OfferID JOIN Users u ON u.UserID=v.MentorUserID WHERE r.UserID=@UserID ORDER BY v.DateTime;
GO
-- ===== Career chat =====
CREATE OR ALTER PROCEDURE SP_StartOnboarding @UserID INT, @Opening NVARCHAR(MAX) AS
BEGIN -- returns the chat that is open, or opens a new one
  SET NOCOUNT ON; SET XACT_ABORT ON; BEGIN TRAN;
  DECLARE @id INT = (SELECT MAX(SessionID) FROM OnboardingSessions WITH (UPDLOCK, HOLDLOCK) WHERE UserID=@UserID AND Status='active');
  IF @id IS NULL BEGIN
    INSERT OnboardingSessions (UserID) VALUES (@UserID); SET @id=SCOPE_IDENTITY();
    INSERT OnboardingMessages (SessionID,Role,Text) VALUES (@id,'bot',@Opening); END
  COMMIT;
  SELECT @id;
END
GO
CREATE OR ALTER PROCEDURE SP_GetOnboardingMessages @SessionID INT, @UserID INT, @IncludeClosed BIT=0 AS -- only a chat of this user
  SELECT m.Role, m.Text, m.SuggestedTitles, s.Experience FROM OnboardingMessages m JOIN OnboardingSessions s ON s.SessionID=m.SessionID
  WHERE s.SessionID=@SessionID AND s.UserID=@UserID AND (s.Status='active' OR @IncludeClosed=1) ORDER BY m.MessageID;
GO
CREATE OR ALTER PROCEDURE SP_AddOnboardingMessages @SessionID INT, @UserText NVARCHAR(MAX), @BotText NVARCHAR(MAX), @SuggestedTitles NVARCHAR(MAX)=NULL, @Experience NVARCHAR(200)=NULL AS
BEGIN
  SET NOCOUNT ON; SET XACT_ABORT ON; BEGIN TRAN;
  INSERT OnboardingMessages (SessionID,Role,Text) VALUES (@SessionID,'user',@UserText);
  INSERT OnboardingMessages (SessionID,Role,Text,SuggestedTitles) VALUES (@SessionID,'bot',@BotText,@SuggestedTitles);
  UPDATE OnboardingSessions SET Experience=ISNULL(@Experience,Experience) WHERE SessionID=@SessionID;
  COMMIT;
END
GO
CREATE OR ALTER PROCEDURE SP_ConfirmOnboarding @SessionID INT, @UserID INT, @Titles NVARCHAR(MAX), @CareerField NVARCHAR(MAX)=NULL, @Roles NVARCHAR(MAX)=NULL, @Experience NVARCHAR(200)=NULL AS
BEGIN -- saves the approved titles, and fills the field, the roles and the experience in the profile. Returns 0 when the chat is not open
  SET NOCOUNT ON; SET XACT_ABORT ON; BEGIN TRAN;
  UPDATE OnboardingSessions SET Status='completed', CompletedAt=GETDATE() WHERE SessionID=@SessionID AND UserID=@UserID AND Status='active';
  IF @@ROWCOUNT=0 BEGIN ROLLBACK; SELECT 0; RETURN; END
  DELETE UserTargetTitles WHERE UserID=@UserID;
  INSERT UserTargetTitles (UserID,Title,CareerField,Role,Source,IsPrimary)
    SELECT @UserID, title, careerField, role, source, isPrimary FROM OPENJSON(@Titles)
    WITH (title NVARCHAR(100), careerField NVARCHAR(150), role NVARCHAR(150), source NVARCHAR(10), isPrimary BIT);
  UPDATE Users SET OnboardingCompleted=1, Experience=ISNULL(@Experience,Experience) WHERE UserID=@UserID;
  EXEC SetUserLists @UserID, @CareerField, @Roles, NULL, NULL;
  COMMIT;
  SELECT 1;
END
GO
CREATE OR ALTER PROCEDURE SP_SaveCvData @UserID INT, @FileName NVARCHAR(200), @ExtractedJson NVARCHAR(MAX), @Skills NVARCHAR(MAX) AS
BEGIN -- the details that the user approved replace those of the CV before
  SET NOCOUNT ON; SET XACT_ABORT ON; BEGIN TRAN;
  DELETE UserCvData WHERE UserID=@UserID;
  INSERT UserCvData (UserID,FileName,ExtractedJson) VALUES (@UserID,@FileName,@ExtractedJson);
  DELETE UserSkills WHERE UserID=@UserID AND Source='cv';
  INSERT UserSkills (UserID,Skill,Source) SELECT @UserID, MIN(value), 'cv' FROM OPENJSON(@Skills) s
    WHERE NOT EXISTS (SELECT 1 FROM UserSkills u WHERE u.UserID=@UserID AND u.Skill=s.value COLLATE DATABASE_DEFAULT) GROUP BY value COLLATE DATABASE_DEFAULT;
  COMMIT;
END
GO
CREATE OR ALTER PROCEDURE SP_GetCvData @UserID INT AS SELECT ExtractedJson FROM UserCvData WHERE UserID=@UserID;
GO
CREATE OR ALTER PROCEDURE SP_GetOnboardingStatus @UserID INT AS
BEGIN
  SELECT OnboardingCompleted, CAST(CASE WHEN EXISTS (SELECT 1 FROM OnboardingSessions s JOIN OnboardingMessages m ON m.SessionID=s.SessionID
    WHERE s.UserID=u.UserID AND s.Status='active' AND m.Role='user') THEN 1 ELSE 0 END AS BIT) InProgress FROM Users u WHERE UserID=@UserID;
  SELECT Title, CareerField, Role, Source, IsPrimary FROM UserTargetTitles WHERE UserID=@UserID ORDER BY IsPrimary DESC, Title;
END
GO
