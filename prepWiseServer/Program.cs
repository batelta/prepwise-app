
using System.Text.Json.Serialization;
using Microsoft.AspNetCore.Http.Features;
using System.Text.Json;
using Microsoft.Extensions.FileProviders;
using Microsoft.AspNetCore.Authentication.JwtBearer;
using Microsoft.IdentityModel.Tokens;
using System.Security.Claims;
using prepWise.BL;
using prepWise.Controllers;
using prepWise.DAL;


var builder = WebApplication.CreateBuilder(args);

// Add services to the container.


builder.Services.Configure<FormOptions>(options =>
{
    options.MultipartBodyLengthLimit = 104857600; // 100MB
});

builder.Services.AddControllers();
// Learn more about configuring Swagger/OpenAPI at https://aka.ms/aspnetcore/swashbuckle
builder.Services.AddEndpointsApiExplorer();
builder.Services.AddSwaggerGen();

builder.Services.AddControllers().AddJsonOptions(options =>
{
    options.JsonSerializerOptions.Converters.Add(new JsonStringEnumConverter(JsonNamingPolicy.CamelCase, allowIntegerValues: false));
});

builder.Services.AddAuthorization();
builder.Services.AddAuthentication(JwtBearerDefaults.AuthenticationScheme).AddJwtBearer(options =>
{
    options.MapInboundClaims = false;
    options.TokenValidationParameters = new TokenValidationParameters
    {
        IssuerSigningKey = Tokens.SigningKey,
        ValidAlgorithms = new[] { SecurityAlgorithms.HmacSha256 },
        ValidateIssuer = false,
        ValidateAudience = false
    };
    options.Events = new JwtBearerEvents
    {
        // the token is good only while the user exists and has the same password. The role is always read from the database.
        OnTokenValidated = context =>
        {
            var identity = (ClaimsIdentity)context.Principal!.Identity!;
            var account = AccessDB.GetAccount(context.Principal.Id());
            if (account == null || identity.FindFirst("stamp")?.Value != Tokens.Stamp(account.Value.passwordHash))
                context.Fail("Sign in again.");
            else
            {
                if (account.Value.isMentor) identity.AddClaim(new Claim("role", "mentor"));
                if (account.Value.isAdmin) identity.AddClaim(new Claim("role", "admin"));
            }
            return Task.CompletedTask;
        }
    };
});

var app = builder.Build();

// Configure the HTTP request pipeline.
if (true)
{
    app.UseSwagger();
    app.UseSwaggerUI();
}

app.UseHttpsRedirection();
app.UseCors(policy => policy.AllowAnyOrigin().AllowAnyHeader().AllowAnyMethod());
// uploadedFiles and wwwroot are not served: a user's file is opened only through FilesController.OpenFile

// the browser version of the app (web-app/), for opening PrepWise from an iPhone on the same Wi-Fi
var webApp = Path.GetFullPath(Path.Combine(Directory.GetCurrentDirectory(), "..", "web-app"));
if (Directory.Exists(webApp))
{
    app.UseFileServer(new FileServerOptions() { FileProvider = new PhysicalFileProvider(webApp) });
}

app.UseAuthentication();
app.UseAuthorization();

// every action needs a signed-in user, except the ones marked [AllowAnonymous]
app.MapControllers().RequireAuthorization();

int hashed = Passwords.HashTextPasswords();
if (hashed > 0) Console.WriteLine($"Hashed the passwords of {hashed} users.");

app.Run();

