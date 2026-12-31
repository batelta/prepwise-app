using Microsoft.AspNetCore.Mvc;
using prepWise.BL;

namespace prepWise.Controllers
{
    // The career chat of a job seeker. Every action works only on the chat of the signed-in user.
    [Route("api/[controller]")]
    [ApiController]
    public class OnboardingController : ControllerBase
    {
        public class TextRequest { public string? Text { get; set; } }
        public class ConfirmRequest { public List<ConfirmedTitle>? Titles { get; set; } public string? Experience { get; set; } }

        public class CorrectCvRequest { public CvData? Cv { get; set; } public string? Text { get; set; } }
        public class ConfirmCvRequest { public string? FileName { get; set; } public CvData? Cv { get; set; } }

        private readonly Onboarding onboarding = new(CareerAi.Create(GeminiClient.Config));

        // has the user finished the chat, and which titles were approved
        [HttpGet("status")]
        public IActionResult Status() => Ok(onboarding.GetStatus(User.Id()));

        // opens a chat, or returns the one that is still open with its messages
        [HttpPost("start")]
        public IActionResult Start() => User.IsMentor() ? SignedInUser.Denied() : Ok(onboarding.Start(User.Id()));

        [HttpPost("{sessionId}/message")]
        public Task<IActionResult> Message(int sessionId, [FromBody] TextRequest request) =>
            AskModel(request.Text, Onboarding.MaxMessageLength, text => onboarding.Answer(sessionId, User.Id(), text));

        // the user wrote a title: which role in the app's list is it closest to
        [HttpPost("{sessionId}/title")]
        public Task<IActionResult> Title(int sessionId, [FromBody] TextRequest request) =>
            AskModel(request.Text, Onboarding.MaxTitleLength, text => onboarding.MapTitle(sessionId, User.Id(), text));

        // saves in the profile the titles and the experience that the user approved
        [HttpPost("{sessionId}/confirm")]
        public IActionResult Confirm(int sessionId, [FromBody] ConfirmRequest request)
        {
            string? problem = Onboarding.Problem(request.Titles, request.Experience);
            if (problem != null) return BadRequest(new { message = problem });
            return onboarding.Confirm(sessionId, User.Id(), request.Titles!, request.Experience) ? Ok(onboarding.GetStatus(User.Id())) : SignedInUser.Denied();
        }

        // reads a CV (PDF or Word) and returns what it understood. The file is not kept, and nothing is saved before confirm
        [HttpPost("{sessionId}/cv")]
        [RequestSizeLimit(CvFile.MaxBytes + 1024 * 1024)]
        public Task<IActionResult> Cv(int sessionId, IFormFile file) => AskModel(async () =>
        {
            if (file.Length > CvFile.MaxBytes) throw new CvException("size");
            using var memory = new MemoryStream();
            await file.CopyToAsync(memory);
            return await onboarding.ReadCv(sessionId, User.Id(), memory.ToArray());
        });

        [HttpPost("{sessionId}/cv/correct")]
        public Task<IActionResult> CorrectCv(int sessionId, [FromBody] CorrectCvRequest request) =>
            AskModel(request.Text, Onboarding.MaxMessageLength, text => onboarding.CorrectCv(sessionId, User.Id(), request.Cv ?? new(), text));

        [HttpPost("{sessionId}/cv/confirm")]
        public IActionResult ConfirmCv(int sessionId, [FromBody] ConfirmCvRequest request)
        {
            var cv = request.Cv?.Clean();
            if (cv == null || cv.IsEmpty) return BadRequest(new { message = "There is nothing to save." });
            string name = Path.GetFileName(request.FileName ?? "").Trim();
            object? saved = onboarding.ConfirmCv(sessionId, User.Id(), name == "" ? "CV" : name.Length > 200 ? name[^200..] : name, cv);
            return saved == null ? SignedInUser.Denied() : Ok(saved);
        }

        private async Task<IActionResult> AskModel<T>(string? text, int maxLength, Func<string, Task<T?>> ask) where T : class
        {
            text = text?.Trim() ?? "";
            if (text.Length == 0 || text.Length > maxLength) return BadRequest(new { message = $"Write up to {maxLength} characters." });
            return await AskModel(() => ask(text));
        }

        private async Task<IActionResult> AskModel<T>(Func<Task<T?>> ask) where T : class
        {
            try
            {
                T? answer = await ask();
                return answer == null ? SignedInUser.Denied() : Ok(answer);
            }
            catch (CvException ex)
            {
                return BadRequest(new { code = ex.Code });
            }
            catch (Exception ex)
            {
                Console.WriteLine("Career chat: " + (ex is System.Text.Json.JsonException ? "the answer is not JSON" : ex.Message)); // never the text of the chat or of a CV
                return StatusCode(502, new { message = "The advisor is not available right now. Please try again." });
            }
        }
    }
}
