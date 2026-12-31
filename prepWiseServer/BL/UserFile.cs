using Microsoft.VisualBasic.FileIO;

namespace prepWise.BL
{
    public class UserFile
    {

        public int FileID { get; set; }
        public int UserID { get; set; }
        public string FileName { get; set; }
        public string FilePath { get; set; }
        public DateTime UploadedAt { get; set; }
        public bool IsDefault { get; set; }
        public string FileType { get; set; }



        // where the file is on the disk
        public string FullPath() => Path.Combine(Directory.GetCurrentDirectory(), "uploadedFiles", "userFiles", Path.GetFileName(FilePath));

        public static UserFile Save(IFormFile file, string fileType)
        {
            var uploadFolder = Path.Combine(Directory.GetCurrentDirectory(), "uploadedFiles", "userFiles");
            Directory.CreateDirectory(uploadFolder);

            // the name on the disk is ours, the original name is kept in the database
            var extension = Path.GetExtension(file.FileName);
            var uniqueFileName = Guid.NewGuid() + (System.Text.RegularExpressions.Regex.IsMatch(extension, @"^\.[A-Za-z0-9]{1,8}$") ? extension : "");
            var fullPath = Path.Combine(uploadFolder, uniqueFileName);

            using (var stream = new FileStream(fullPath, FileMode.Create))
            {
                file.CopyTo(stream);
            }

            var relativePath = $"/Images/UserFiles/{uniqueFileName}";


            return new UserFile
            {
                FileName = file.FileName,
                FilePath = relativePath,
                FileType = fileType,
                UploadedAt = DateTime.Now,
                IsDefault = true
            };
        }
    }
}