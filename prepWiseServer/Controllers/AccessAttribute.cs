using System.Reflection;
using System.Security.Claims;
using Microsoft.AspNetCore.Mvc;
using Microsoft.AspNetCore.Mvc.Filters;
using prepWise.DAL;

namespace prepWise.Controllers
{
    public static class SignedInUser
    {
        public static int Id(this ClaimsPrincipal user) => int.Parse(user.FindFirstValue("uid") ?? "0");
        public static bool IsAdmin(this ClaimsPrincipal user) => user.HasClaim("role", "admin");
        public static bool IsMentor(this ClaimsPrincipal user) => user.HasClaim("role", "mentor");

        public static ObjectResult Denied() => new(new { message = "You do not have access to this." }) { StatusCode = 403 };
    }

    // What the signed-in user must own to use an action. Every value is the name of an argument of the action
    // ("userId"), or of a property in its body ("session.JourneyID"). A name that starts with "?" may be missing.
    // When a few are set, all of them are checked.
    public class AccessAttribute : ActionFilterAttribute
    {
        public string? Self { get; set; }          // my own user id. "a|b" = one of them is mine
        public string? Profile { get; set; }       // a mentor, somebody I was matched with, or me
        public string? Application { get; set; }   // my application
        public string? File { get; set; }          // my file
        public string? Journey { get; set; }       // I am the job seeker or the mentor
        public string? Session { get; set; }       // the same, by session
        public string? SessionMentor { get; set; } // I am the mentor of the session
        public string? Task { get; set; }          // a task in one of my sessions
        public string? Offer { get; set; }         // my mentor offer
        public bool Mentor { get; set; }           // mentors only
        public bool Admin { get; set; }            // admin only
        public bool OrAdmin { get; set; }          // the admin does not need the checks

        public override void OnActionExecuting(ActionExecutingContext context)
        {
            var user = context.HttpContext.User;
            int me = user.Id();
            if ((Admin || OrAdmin) && user.IsAdmin()) return;

            bool allowed = !Admin
                && (!Mentor || user.IsMentor())
                && (Self == null || Self.Split('|').Any(name => Value(context, name) == me))
                && Check(context, Profile, id => AccessDB.CanSeeProfile(me, id))
                && Check(context, Application, id => AccessDB.OwnsApplication(me, id))
                && Check(context, File, id => AccessDB.OwnsFile(me, id))
                && Check(context, Journey, id => AccessDB.IsInJourney(me, id))
                && Check(context, Session, id => AccessDB.IsInSession(me, id))
                && Check(context, SessionMentor, id => AccessDB.IsMentorOfSession(me, id))
                && Check(context, Task, id => AccessDB.IsInTask(me, id))
                && Check(context, Offer, id => AccessDB.OwnsOffer(me, id));

            if (!allowed) context.Result = SignedInUser.Denied();
        }

        private static bool Check(ActionExecutingContext context, string? name, Func<int, bool> owns)
        {
            if (name == null) return true;
            int? id = Value(context, name.TrimStart('?'));
            return id == null ? name.StartsWith('?') : owns(id.Value);
        }

        private static int? Value(ActionExecutingContext context, string name)
        {
            var path = name.Split('.');
            context.ActionArguments.TryGetValue(path[0], out object? value);
            foreach (var property in path.Skip(1))
                value = value?.GetType().GetProperty(property, BindingFlags.Public | BindingFlags.Instance | BindingFlags.IgnoreCase)?.GetValue(value);
            return value as int?;
        }
    }
}
