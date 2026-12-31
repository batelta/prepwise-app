using Microsoft.AspNetCore.Http;
using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;
using prepWise.BL;
using prepWise.DAL;
using System;
using System.IO;
using System.Threading.Tasks;

namespace prepWise.Controllers
{
    [ApiController]
    [Route("api/[controller]")]
    public class FilesController : ControllerBase
    {

       
        [ApiExplorerSettings(IgnoreApi = true)]
        [HttpPost("upload-file")]
        [Consumes("multipart/form-data")]
        [Access(Self = "userId", Application = "?applicationId", Session = "?sessionId")]
        public IActionResult UploadFile(
    [FromQuery] int userId,
    [FromForm] IFormFile file,
    [FromQuery] int? applicationId = null,
    [FromQuery] int? sessionId = null,
    [FromQuery] bool saveToFileList = true
)
        {
            if (file == null || file.Length == 0)
                return BadRequest("No file uploaded.");

            if (userId <= 0)
                return BadRequest("Invalid user ID.");

            try
            {
                //  שמירת הקובץ בפועל
                var userFile = UserFile.Save(file, "Resume");

                userFile.UserID = userId;

                int fileId = -1;

                if (sessionId.HasValue)
                {
                    Console.WriteLine($" Linking file to session {sessionId.Value} for user {userId}");
                    User user = new User();
                    fileId = user.LinkOrInsertUserFile(userFile, sessionId.Value, saveToFileList);
                }
                else
                {
                    Console.WriteLine($" Linking file to application {applicationId} for user {userId}");
                    UsersDB db = new UsersDB();
                    fileId = db.AddUserFile(userFile, applicationId);
                }

                if (fileId <= 0)
                {
                    Console.WriteLine(" File saved, but linking failed.");
                    return StatusCode(500, "File saved but failed to link to user/session/application.");
                }

                return Ok(new { fileId, message = "File uploaded successfully." });
            }
            catch (Exception ex)
            {
                Console.WriteLine(" Exception in UploadFile:");
                Console.WriteLine(ex.Message);
                Console.WriteLine(ex.StackTrace);
                return StatusCode(500, $"Error: {ex.Message}");
            }
        }



        // The app gets this link, signed, in the lists below. It works for one hour (Tokens.FileLink).
        [AllowAnonymous]
        [HttpGet("open/{fileId}")]
        public IActionResult OpenFile(int fileId, [FromQuery] long expires, [FromQuery] string signature)
        {
            if (!Tokens.IsFileLinkValid(fileId, expires, signature))
                return StatusCode(403, "This link has expired. Open the file again from the app.");

            var file = new UsersDB().GetFileById(fileId);
            if (file == null || !System.IO.File.Exists(file.FullPath()))
                return NotFound("File not found.");

            // only these open inside the browser, any other type is downloaded, so an uploaded page cannot run code here
            string? type = Path.GetExtension(file.FullPath()).ToLower() switch
            {
                ".pdf" => "application/pdf",
                ".png" => "image/png",
                ".jpg" or ".jpeg" => "image/jpeg",
                _ => null
            };
            Response.Headers["X-Content-Type-Options"] = "nosniff";
            Response.Headers["Cache-Control"] = "private, no-store";
            var disposition = new Microsoft.Net.Http.Headers.ContentDispositionHeaderValue(type == null ? "attachment" : "inline");
            disposition.SetHttpFileName(file.FileName);
            Response.Headers["Content-Disposition"] = disposition.ToString();
            return PhysicalFile(file.FullPath(), type ?? "application/octet-stream");
        }

        [HttpGet("get-user-files")]
        [Access(Self = "userId")]
        public IActionResult GetUserFiles([FromQuery] int userId, [FromQuery] int? applicationId = null)
        {
            try
            {
                var user = new User { UserID = userId };
                var files = user.GetFiles(applicationId);
                return Ok(files);
            }
            catch (Exception ex)
            {
                return StatusCode(500, ex.Message);
            }
        }






        [HttpDelete("delete-user-file")]
        [Access(Self = "userId")]
        public IActionResult DeleteUserFile([FromQuery] int userId, [FromQuery] int fileId)
        {
            try
            {
                var user = new User { UserID = userId };

                // משיכת פרטי הקובץ לבדיקה
                var file = new UsersDB().GetFileById(fileId);
                if (file == null || file.UserID != user.UserID)
                    return NotFound("File not found or not owned by user.");

                // מחיקה
                bool deleted = user.DeleteUserFile(fileId);
                if (!deleted)
                    return StatusCode(500, "Failed to delete file.");

                // מחיקת קובץ פיזי
                var fullPath = file.FullPath();
                if (System.IO.File.Exists(fullPath))
                    System.IO.File.Delete(fullPath);

                return Ok("File deleted successfully.");
            }
            catch (Exception ex)
            {
                return StatusCode(500, "Server error: " + ex.Message);
            }
        }

        [HttpDelete("unlink-file-from-application")]
        [Access(Application = "applicationId")]
        public IActionResult UnlinkFileFromApplication([FromQuery] int applicationId, [FromQuery] int fileId)
        {
            try
            {
                var user = new User(); // אם אין צורך במשתמש מחובר
                bool success = user.UnlinkFileFromApplication(applicationId, fileId);

                if (!success)
                    return NotFound("File not linked to the application or already removed.");

                return Ok("File successfully unlinked from application.");
            }
            catch (Exception ex)
            {
                return StatusCode(500, "Server error: " + ex.Message);
            }
        }


        
        [HttpPost("UploadSessionFile")]
        [Access(Session = "sessionId", File = "file.FileID")]
        public IActionResult UploadSessionFile([FromBody] UserFile file, int sessionId, bool saveToFileList)
        {
            try
            {
                UsersDB db = new UsersDB();

                // ✅ If only fileID is provided, fetch full file data
                file = db.GetFileById(file.FileID); // only the id is taken from the app

                User user = new User();
                int fileId = user.LinkOrInsertUserFile(file, sessionId, saveToFileList);

                return Ok(new { FileID = fileId });
            }
            catch (Exception ex)
            {
                return BadRequest(new { error = ex.Message });
            }
        }
        ///NEW BATEL CHECKING 
        [HttpGet("GetSessionFiles")]
        [Access(Session = "sessionId")]
        public IActionResult GetSessionFiles(int sessionId)
        {
            try
            {
                User user = new User();
                var files = user.GetSessionFiles(sessionId);
                // Convert to camelCase for JavaScript consumption
                var formattedFiles = files.Select(f => new {
                    fileID = f.FileID,
                    fileName = f.FileName,
                    filePath = f.FilePath,
                    fileType = f.FileType,
                    userID = f.UserID
                }).ToList();

                return Ok(new { files = formattedFiles });
            }
            catch (Exception ex)
            {
                return BadRequest(new { error = ex.Message });
            }
        }

        [HttpDelete("DeleteSessionFile")]
        [Access(Session = "sessionId")]
        public IActionResult DeleteSessionFile(int sessionId, int fileId)
        {
            try
            {
                User user = new User();
                bool success = user.RemoveFileFromSession(sessionId, fileId);

                if (success)
                {
                    return Ok(new { message = "File removed from session successfully" });
                }
                else
                {
                    return BadRequest(new { error = "Failed to remove file from session" });
                }
            }
            catch (Exception ex)
            {
                return BadRequest(new { error = ex.Message });
            }
        }

    }

}