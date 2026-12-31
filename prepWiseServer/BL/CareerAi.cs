using System.Text.Json;
using Anthropic;
using Anthropic.Models.Beta.Messages;

namespace prepWise.BL
{
    // Pdf: a file that the model reads together with the text
    public record AiMessage(bool FromUser, string Text, byte[]? Pdf = null);

    // The model behind the career chat. "Ai:Provider" in appsettings.json chooses which one: Gemini or Claude.
    // Both get the same instructions and must answer with JSON that fits the schema.
    public interface ICareerAi
    {
        Task<string> Ask(string instructions, List<AiMessage> messages, Dictionary<string, JsonElement> schema);
    }

    public static class CareerAi
    {
        public static ICareerAi Create(IConfiguration config) =>
            string.Equals(config["Ai:Provider"], "Claude", StringComparison.OrdinalIgnoreCase)
                ? new ClaudeAi(config)
                : new GeminiAi(config);
    }

    public class GeminiAi : ICareerAi
    {
        private static readonly HttpClient http = new HttpClient { Timeout = TimeSpan.FromSeconds(45) };
        private readonly IConfiguration config;
        public GeminiAi(IConfiguration config) => this.config = config;

        private static List<object> Parts(AiMessage message)
        {
            var parts = new List<object> { new { text = message.Text } };
            if (message.Pdf != null) parts.Insert(0, new { inlineData = new { mimeType = "application/pdf", data = Convert.ToBase64String(message.Pdf) } });
            return parts;
        }

        public async Task<string> Ask(string instructions, List<AiMessage> messages, Dictionary<string, JsonElement> schema)
        {
            var request = new HttpRequestMessage(HttpMethod.Post,
                $"https://generativelanguage.googleapis.com/v1beta/models/{config["Gemini:Model"]}:generateContent");
            request.Headers.Add("x-goog-api-key", config["Gemini:ApiKey"]);
            request.Content = JsonContent.Create(new
            {
                systemInstruction = new { parts = new[] { new { text = instructions } } },
                contents = messages.Select(m => new { role = m.FromUser ? "user" : "model", parts = Parts(m) }),
                generationConfig = new { responseMimeType = "application/json", responseJsonSchema = schema }
            });
            var response = await http.SendAsync(request);
            if (!response.IsSuccessStatusCode)
                throw new Exception($"Gemini returned {(int)response.StatusCode}");

            var json = await response.Content.ReadFromJsonAsync<JsonElement>();
            var parts = json.GetProperty("candidates")[0].GetProperty("content").GetProperty("parts");
            return string.Concat(parts.EnumerateArray().Select(p => p.TryGetProperty("text", out var t) ? t.GetString() : ""));
        }
    }

    public class ClaudeAi : ICareerAi
    {
        private readonly IConfiguration config;
        public ClaudeAi(IConfiguration config) => this.config = config;

        private static List<BetaContentBlockParam> Blocks(AiMessage message)
        {
            var blocks = new List<BetaContentBlockParam> { new BetaTextBlockParam { Text = message.Text } };
            if (message.Pdf != null) blocks.Insert(0, new BetaRequestDocumentBlock { Source = new BetaBase64PdfSource { Data = Convert.ToBase64String(message.Pdf) } });
            return blocks;
        }

        public async Task<string> Ask(string instructions, List<AiMessage> messages, Dictionary<string, JsonElement> schema)
        {
            var key = config["Claude:ApiKey"]; // when it is empty, the client looks for ANTHROPIC_API_KEY itself
            var client = string.IsNullOrEmpty(key) ? new AnthropicClient() : new AnthropicClient { ApiKey = key };
            var response = await client.Beta.Messages.Create(new MessageCreateParams
            {
                Model = config["Claude:Model"] ?? "claude-opus-5-6",
                MaxTokens = 16000,
                System = instructions,
                Messages = messages.Select(m => m.FromUser
                    ? (BetaMessageParam)new BetaUserMessageParam { Content = Blocks(m) }
                    : new BetaAssistantMessageParam { Content = m.Text }).ToList(),
                OutputConfig = new BetaOutputConfig { Effort = Effort.Low, Format = new BetaJsonOutputFormat { Schema = schema } },
                // when the model declines a request, another Claude model answers it
                Betas = new List<Anthropic.Core.ApiEnum<string, Anthropic.Models.Beta.AnthropicBeta>> { "server-side-fallback-2026-07-01" },
                Fallbacks = new Default(),
            });
            if (response.StopReason != "end_turn")
                throw new Exception($"Claude stopped: {response.StopReason?.Raw()}");
            return response.Content.Select(b => b.Value).OfType<BetaTextBlock>().Last().Text;
        }
    }
}
