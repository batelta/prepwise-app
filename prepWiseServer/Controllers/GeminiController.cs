using Microsoft.AspNetCore.Mvc;
using prepWise.BL;

namespace prepWise.Controllers
{
    [Route("api/[controller]")]
    [ApiController]
    public class GeminiController : ControllerBase
    {
        public class ChatRequest { public string Text { get; set; } }

        // the app's chat goes through the server, so the key is not inside the app
        [HttpPost("chat")]
        public async Task<IActionResult> Chat([FromBody] ChatRequest request)
        {
            try
            {
                return Ok(new { text = await GeminiClient.Ask(request.Text) });
            }
            catch (Exception ex)
            {
                return StatusCode(502, new { message = ex.Message });
            }
        }
    }
}
