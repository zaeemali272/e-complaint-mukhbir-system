using EComplaint.Api.Repositories;
using EComplaint.Api.Services;

var builder = WebApplication.CreateBuilder(args);

// Add services to the container.
builder.Services.AddControllers();
builder.Services.AddSingleton<DatabaseConnectionFactory>();
// Stage 2 online FIR flow (additive)
builder.Services.AddScoped<IComplaintRepository, ComplaintRepository>();
builder.Services.AddScoped<IComplaintService, ComplaintService>();
// Allowed frontend origins: localhost for dev plus anything configured in
// Cors:AllowedOrigins (appsettings / environment), e.g. the Vercel domain:
//   Cors__AllowedOrigins__0=https://e-complaint-mukhbir-system.vercel.app
var allowedOrigins = builder.Configuration
    .GetSection("Cors:AllowedOrigins")
    .Get<string[]>() ?? Array.Empty<string>();
builder.Services.AddCors(options =>
{
    options.AddPolicy("FrontendPolicy", policy =>
    {
        policy.WithOrigins(
                  allowedOrigins
                      .Concat(new[] { "http://localhost:3000", "https://localhost:3000" })
                      .Distinct()
                      .ToArray())
              .AllowAnyHeader()
              .AllowAnyMethod();
    });
});

// Learn more about configuring OpenAPI at https://aka.ms/aspnet/openapi
builder.Services.AddOpenApi();

var app = builder.Build();

// Test database connection on startup
try
{
    using var scope = app.Services.CreateScope();
    var dbFactory = scope.ServiceProvider.GetRequiredService<DatabaseConnectionFactory>();
    await dbFactory.TestConnectionAsync();
    Console.WriteLine("[DATABASE] Connected to EComplaintMukhbirDb successfully.");
}
catch (Exception ex)
{
    Console.WriteLine($"[DATABASE] Connection failed: {ex.Message}");
}

// Configure the HTTP request pipeline.
if (app.Environment.IsDevelopment())
{
    app.MapOpenApi();
}

app.UseHttpsRedirection();

app.UseCors("FrontendPolicy");

app.UseAuthorization();

app.MapControllers();

// Simple liveness probe for hosting platforms / manual checks.
app.MapGet("/health", () => Results.Ok(new { status = "ok" }));

app.Run();