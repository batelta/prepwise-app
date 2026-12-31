using System.Text.Json;

namespace prepWise.BL
{
    // Gemini settings ("Gemini" in appsettings.json, the key itself is in appsettings.Local.json, which is not in git) and the chat call used by the robot button in the app
    public static class GeminiClient
    {
        private static readonly HttpClient http = new HttpClient { Timeout = TimeSpan.FromSeconds(60) };
        private static readonly IConfigurationRoot config = new ConfigurationBuilder().AddJsonFile("appsettings.json").AddJsonFile("appsettings.Local.json", optional: true).AddEnvironmentVariables().Build();

        public static IConfiguration Config => config;

        public static string GenerateContentUrl =>
            $"https://generativelanguage.googleapis.com/v1beta/models/{config["Gemini:Model"]}:generateContent?key={config["Gemini:ApiKey"]}";

        public static async Task<string> Ask(string text)
        {
            var body = new { contents = new[] { new { role = "user", parts = new[] { new { text } } } } };
            var response = await http.PostAsJsonAsync(GenerateContentUrl, body);
            if (!response.IsSuccessStatusCode)
                throw new Exception($"Gemini returned {(int)response.StatusCode}");

            var json = await response.Content.ReadFromJsonAsync<JsonElement>();
            var parts = json.GetProperty("candidates")[0].GetProperty("content").GetProperty("parts");
            return string.Concat(parts.EnumerateArray().Select(p => p.TryGetProperty("text", out var t) ? t.GetString() : ""));
        }
    }
}
