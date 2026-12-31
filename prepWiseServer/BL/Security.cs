using System.IdentityModel.Tokens.Jwt;
using System.Security.Claims;
using System.Security.Cryptography;
using System.Text;
using Microsoft.AspNetCore.Identity;
using Microsoft.Data.SqlClient;
using Microsoft.IdentityModel.Tokens;
using prepWise.DAL;

namespace prepWise.BL
{
    // Passwords are kept only as a salted hash (PBKDF2, the ASP.NET Core Identity format), never as text
    public static class Passwords
    {
        public const int MinLength = 5;
        private static readonly PasswordHasher<object> hasher = new();

        public static string Hash(string password) => hasher.HashPassword(null!, password);

        public static bool Verify(string hash, string? password) =>
            !string.IsNullOrEmpty(password) && hasher.VerifyHashedPassword(null!, hash, password) != PasswordVerificationResult.Failed;

        // Users that were added before the passwords were hashed, or by 03_seed.sql, still have text passwords. Runs when the server starts.
        public static int HashTextPasswords()
        {
            using var con = new UsersDB().connect("myProjDB");
            var users = new List<(int id, string password)>();
            using (var cmd = new SqlCommand("SELECT UserID, Password FROM Users WHERE LEN(Password)<>84 OR Password NOT LIKE 'AQAAAA%' COLLATE Latin1_General_BIN2", con))
            using (var reader = cmd.ExecuteReader())
                while (reader.Read()) users.Add((reader.GetInt32(0), reader.GetString(1)));

            foreach (var (id, password) in users)
            {
                using var update = new SqlCommand("UPDATE Users SET Password=@hash WHERE UserID=@id AND Password=@old", con);
                update.Parameters.AddWithValue("@hash", Hash(password));
                update.Parameters.AddWithValue("@id", id);
                update.Parameters.AddWithValue("@old", password);
                update.ExecuteNonQuery();
            }
            return users.Count;
        }
    }

    // The signed token that the app gets at sign-in and sends with every request
    public static class Tokens
    {
        private static readonly byte[] key = LoadKey();
        public static readonly SymmetricSecurityKey SigningKey = new(Derive("sign-in"));

        // "Auth:Key" from the environment or appsettings.Local.json. Without it a random key is created once in auth.key (not in git).
        private static byte[] LoadKey()
        {
            var config = new ConfigurationBuilder().AddJsonFile("appsettings.json").AddJsonFile("appsettings.Local.json", optional: true).AddEnvironmentVariables().Build();
            if (!string.IsNullOrWhiteSpace(config["Auth:Key"])) return SHA256.HashData(Encoding.UTF8.GetBytes(config["Auth:Key"]));

            const string file = "auth.key";
            if (!File.Exists(file)) File.WriteAllText(file, Convert.ToBase64String(RandomNumberGenerator.GetBytes(32)));
            return Convert.FromBase64String(File.ReadAllText(file));
        }

        private static byte[] Derive(string purpose) => HMACSHA256.HashData(key, Encoding.UTF8.GetBytes(purpose));

        public static string Create(int userId, string passwordHash) => new JwtSecurityTokenHandler().WriteToken(new JwtSecurityToken(
            claims: new[] { new Claim("uid", userId.ToString()), new Claim("stamp", Stamp(passwordHash)) },
            expires: DateTime.UtcNow.AddDays(30),
            signingCredentials: new SigningCredentials(SigningKey, SecurityAlgorithms.HmacSha256)));

        // Changes together with the password, so a new password signs out the other devices
        public static string Stamp(string passwordHash) => Convert.ToHexString(SHA256.HashData(Encoding.UTF8.GetBytes(passwordHash)))[..16];

        // A file is opened by the phone's browser, which cannot send the token, so the app gets a link that works for one hour
        public static string FileLink(int fileId)
        {
            long expires = DateTimeOffset.UtcNow.AddHours(1).ToUnixTimeSeconds();
            return $"/api/Files/open/{fileId}?expires={expires}&signature={FileSignature(fileId, expires)}";
        }

        public static bool IsFileLinkValid(int fileId, long expires, string signature) =>
            expires > DateTimeOffset.UtcNow.ToUnixTimeSeconds() &&
            CryptographicOperations.FixedTimeEquals(Encoding.UTF8.GetBytes(FileSignature(fileId, expires)), Encoding.UTF8.GetBytes(signature));

        private static string FileSignature(int fileId, long expires) =>
            Convert.ToHexString(HMACSHA256.HashData(Derive("file-link"), Encoding.UTF8.GetBytes($"{fileId}:{expires}")));
    }

    // The chat, the calendar and the notifications are read by the app straight from Firebase. This short-lived token tells
    // Firebase who the user is, and firestore.rules decides what they may see. The key is firebase-key.json (not in git).
    public static class FirebaseTokens
    {
        private const string file = "firebase-key.json";
        private const string audience = "https://identitytoolkit.googleapis.com/google.identity.identitytoolkit.v1.IdentityToolkit";
        private static readonly Lazy<(string email, SigningCredentials signing)?> account = new(Load);

        private static (string, SigningCredentials)? Load()
        {
            if (!File.Exists(file)) return null;
            using var json = System.Text.Json.JsonDocument.Parse(File.ReadAllText(file));
            var rsa = RSA.Create();
            rsa.ImportFromPem(json.RootElement.GetProperty("private_key").GetString());
            return (json.RootElement.GetProperty("client_email").GetString()!, new SigningCredentials(new RsaSecurityKey(rsa), SecurityAlgorithms.RsaSha256));
        }

        // null when the server has no key
        public static string? Create(int userId, string email)
        {
            if (account.Value is not var (issuer, signing)) return null;
            long now = DateTimeOffset.UtcNow.ToUnixTimeSeconds();
            return new JwtSecurityTokenHandler().WriteToken(new JwtSecurityToken(new JwtHeader(signing), new JwtPayload
            {
                ["iss"] = issuer, ["sub"] = issuer, ["aud"] = audience, ["iat"] = now, ["exp"] = now + 600,
                ["uid"] = userId.ToString(),
                ["claims"] = new Dictionary<string, object> { ["userId"] = userId, ["mail"] = email.ToLowerInvariant() }
            }));
        }
    }
}
