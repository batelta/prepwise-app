using System.Data;
using System.Text.Json;
using Microsoft.Data.SqlClient;
using prepWise.BL;

namespace prepWise.DAL
{
    public class OnboardingDB
    {
        private static readonly JsonSerializerOptions json = new(JsonSerializerDefaults.Web);

        private static SqlConnection Connect()
        {
            IConfigurationRoot configuration = new ConfigurationBuilder().AddJsonFile("appsettings.json").Build();
            SqlConnection con = new SqlConnection(configuration.GetConnectionString("myProjDB"));
            con.Open();
            return con;
        }

        private static SqlCommand Procedure(SqlConnection con, string name, params (string name, object? value)[] parameters)
        {
            SqlCommand cmd = new SqlCommand(name, con) { CommandType = CommandType.StoredProcedure };
            foreach (var p in parameters) cmd.Parameters.AddWithValue(p.name, p.value ?? DBNull.Value);
            return cmd;
        }

        public int Start(int userId, string opening)
        {
            using SqlConnection con = Connect();
            using SqlCommand cmd = Procedure(con, "SP_StartOnboarding", ("@UserID", userId), ("@Opening", opening));
            return Convert.ToInt32(cmd.ExecuteScalar());
        }

        // empty when it is not an open chat of this user
        public List<OnboardingMessage> GetMessages(int sessionId, int userId) => GetMessages(sessionId, userId, out _);

        public List<OnboardingMessage> GetMessages(int sessionId, int userId, out string? experience, bool includeClosed = false)
        {
            experience = null;
            using SqlConnection con = Connect();
            using SqlCommand cmd = Procedure(con, "SP_GetOnboardingMessages", ("@SessionID", sessionId), ("@UserID", userId), ("@IncludeClosed", includeClosed));
            using SqlDataReader reader = cmd.ExecuteReader();
            var messages = new List<OnboardingMessage>();
            while (reader.Read())
            {
                experience = reader.IsDBNull(3) ? null : reader.GetString(3);
                messages.Add(new OnboardingMessage
                {
                    Role = reader.GetString(0),
                    Text = reader.GetString(1),
                    SuggestedTitles = reader.IsDBNull(2) ? null : JsonSerializer.Deserialize<List<SuggestedTitle>>(reader.GetString(2), json)
                });
            }
            return messages;
        }

        public void AddMessages(int sessionId, string userText, string botText, string? suggestedTitles, string? experience)
        {
            using SqlConnection con = Connect();
            using SqlCommand cmd = Procedure(con, "SP_AddOnboardingMessages", ("@SessionID", sessionId), ("@UserText", userText),
                ("@BotText", botText), ("@SuggestedTitles", suggestedTitles), ("@Experience", experience));
            cmd.ExecuteNonQuery();
        }

        public bool Confirm(int sessionId, int userId, string titles, string? careerField, string? roles, string? experience)
        {
            using SqlConnection con = Connect();
            using SqlCommand cmd = Procedure(con, "SP_ConfirmOnboarding", ("@SessionID", sessionId), ("@UserID", userId),
                ("@Titles", titles), ("@CareerField", careerField), ("@Roles", roles), ("@Experience", experience));
            return Convert.ToInt32(cmd.ExecuteScalar()) == 1;
        }

        // skills: a JSON list of names
        public void SaveCv(int userId, string fileName, string cv, string skills)
        {
            using SqlConnection con = Connect();
            using SqlCommand cmd = Procedure(con, "SP_SaveCvData", ("@UserID", userId), ("@FileName", fileName), ("@ExtractedJson", cv), ("@Skills", skills));
            cmd.ExecuteNonQuery();
        }

        public string? GetCv(int userId)
        {
            using SqlConnection con = Connect();
            using SqlCommand cmd = Procedure(con, "SP_GetCvData", ("@UserID", userId));
            return cmd.ExecuteScalar() as string;
        }

        public object GetStatus(int userId)
        {
            using SqlConnection con = Connect();
            using SqlCommand cmd = Procedure(con, "SP_GetOnboardingStatus", ("@UserID", userId));
            using SqlDataReader reader = cmd.ExecuteReader();
            reader.Read();
            bool completed = reader.GetBoolean(0), inProgress = reader.GetBoolean(1);
            reader.NextResult();
            string? Text(int i) => reader.IsDBNull(i) ? null : reader.GetString(i);
            var titles = new List<ConfirmedTitle>();
            while (reader.Read())
                titles.Add(new ConfirmedTitle { Title = reader.GetString(0), CareerField = Text(1), Role = Text(2), Source = reader.GetString(3), IsPrimary = reader.GetBoolean(4) });
            return new { completed, inProgress, titles };
        }
    }
}
