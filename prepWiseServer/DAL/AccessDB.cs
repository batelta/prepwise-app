using Microsoft.Data.SqlClient;

namespace prepWise.DAL
{
    // Who owns what. Used by AccessAttribute before an action runs.
    public static class AccessDB
    {
        private const string InJourney = "@me IN (j.JobSeekerID, j.MentorID)";

        public static bool CanSeeProfile(int me, int id) => Exists(
            $"SELECT 1 FROM Users u WHERE u.UserID=@id AND (u.UserID=@me OR u.IsMentor=1 OR EXISTS (SELECT 1 FROM Journeys j WHERE {InJourney} AND @id IN (j.JobSeekerID, j.MentorID)))", me, id);
        public static bool OwnsApplication(int me, int id) => Exists("SELECT 1 FROM Applications WHERE ApplicationID=@id AND UserID=@me", me, id);
        public static bool OwnsFile(int me, int id) => Exists("SELECT 1 FROM UserFiles WHERE FileID=@id AND UserID=@me", me, id);
        public static bool OwnsOffer(int me, int id) => Exists("SELECT 1 FROM MentorOffer WHERE OfferID=@id AND MentorUserID=@me", me, id);
        public static bool IsInJourney(int me, int id) => Exists($"SELECT 1 FROM Journeys j WHERE j.JourneyID=@id AND {InJourney}", me, id);
        public static bool IsInSession(int me, int id) => Exists($"SELECT 1 FROM Sessions s JOIN Journeys j ON j.JourneyID=s.JourneyID WHERE s.SessionID=@id AND {InJourney}", me, id);
        public static bool IsMentorOfSession(int me, int id) => Exists("SELECT 1 FROM Sessions s JOIN Journeys j ON j.JourneyID=s.JourneyID WHERE s.SessionID=@id AND j.MentorID=@me", me, id);
        public static bool IsJobSeekerOfSession(int jobSeekerId, int id) => Exists("SELECT 1 FROM Sessions s JOIN Journeys j ON j.JourneyID=s.JourneyID WHERE s.SessionID=@id AND j.JobSeekerID=@me", jobSeekerId, id);
        public static bool IsInTask(int me, int id) => Exists($"SELECT 1 FROM Tasks t JOIN Sessions s ON s.SessionID=t.SessionID JOIN Journeys j ON j.JourneyID=s.JourneyID WHERE t.TaskID=@id AND {InJourney}", me, id);

        // null = the user was deleted
        public static (string passwordHash, bool isMentor, bool isAdmin)? GetAccount(int userId)
        {
            using var con = new UsersDB().connect("myProjDB");
            using var cmd = new SqlCommand("SELECT Password, IsMentor, IsAdmin FROM Users WHERE UserID=@id", con);
            cmd.Parameters.AddWithValue("@id", userId);
            using var reader = cmd.ExecuteReader();
            return reader.Read() ? (reader.GetString(0), reader.GetBoolean(1), reader.GetBoolean(2)) : null;
        }

        public static string? GetEmail(int userId)
        {
            using var con = new UsersDB().connect("myProjDB");
            using var cmd = new SqlCommand("SELECT Email FROM Users WHERE UserID=@id", con);
            cmd.Parameters.AddWithValue("@id", userId);
            return cmd.ExecuteScalar() as string;
        }

        private static bool Exists(string sql, int me, int id)
        {
            using var con = new UsersDB().connect("myProjDB");
            using var cmd = new SqlCommand(sql, con);
            cmd.Parameters.AddWithValue("@me", me);
            cmd.Parameters.AddWithValue("@id", id);
            return cmd.ExecuteScalar() != null;
        }
    }
}
