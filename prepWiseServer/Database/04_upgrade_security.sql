-- Only for a database that was created before the sign-in change (01-03 already include this). Safe to run again.
-- The text passwords are hashed by the server itself the next time it starts.
USE PrepWiseLocal;
GO
IF COL_LENGTH('Users','IsAdmin') IS NULL
BEGIN
  ALTER TABLE Users ADD IsAdmin BIT NOT NULL DEFAULT 0;
  EXEC('UPDATE Users SET IsAdmin=1 WHERE Email=''admin@gmail.com''');
END
GO
EXEC sp_refreshview 'vUserDetails';
GO
DROP PROCEDURE IF EXISTS SP_FindUserByEmailPassword;
GO
CREATE OR ALTER PROCEDURE SP_FindUserByEmail @Email NVARCHAR(200) AS
  SELECT * FROM Users WHERE Email=@Email;
GO
