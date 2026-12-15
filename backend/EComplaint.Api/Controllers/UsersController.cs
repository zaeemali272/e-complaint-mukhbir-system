using EComplaint.Api.Models;
using EComplaint.Api.Repositories;
using Microsoft.AspNetCore.Mvc;
using Microsoft.Data.SqlClient;

namespace EComplaint.Api.Controllers;

[ApiController]
[Route("api/[controller]")]
public class UsersController : ControllerBase
{
    private static readonly HashSet<string> AllowedRoles = new(StringComparer.Ordinal)
    {
        "Complainant",
        "Mukhbir",
        "PoliceOfficer"
    };

    private readonly DatabaseConnectionFactory _dbFactory;

    public UsersController(DatabaseConnectionFactory dbFactory)
    {
        _dbFactory = dbFactory;
    }

    [HttpGet("me")]
    public async Task<ActionResult<UserProfileDto>> GetMe([FromQuery] string? clerkUserId)
    {
        var resolvedClerkId = !string.IsNullOrWhiteSpace(clerkUserId)
            ? clerkUserId.Trim()
            : Request.Headers["X-Clerk-User-Id"].FirstOrDefault()?.Trim();

        if (string.IsNullOrWhiteSpace(resolvedClerkId))
        {
            return BadRequest(new { message = "clerkUserId is required." });
        }

        await using var connection = _dbFactory.CreateConnection();
        await connection.OpenAsync();

        const string sql = @"
            SELECT
                u.UserId,
                u.ClerkUserId,
                u.AreaId,
                a.AreaName,
                COALESCE(po.StationName, a.StationName) AS StationName,
                u.FullName,
                u.CNIC,
                u.Phone,
                u.Email,
                u.Role,
                po.BadgeNumber,
                po.Rank,
                u.CreatedAt
            FROM dbo.Users u
            LEFT JOIN dbo.Areas a ON u.AreaId = a.AreaId
            LEFT JOIN dbo.PoliceOfficers po ON u.UserId = po.UserId
            WHERE u.ClerkUserId = @ClerkUserId AND u.IsActive = 1;";

        await using var command = new SqlCommand(sql, connection);
        command.Parameters.AddWithValue("@ClerkUserId", resolvedClerkId);

        await using var reader = await command.ExecuteReaderAsync();
        if (!await reader.ReadAsync())
        {
            return NotFound(new { message = "User profile not found." });
        }

        var role = reader.GetString(9);
        DomainUser domainUser = role switch
        {
            "Mukhbir" => new MukhbirUser(),
            "PoliceOfficer" => new PoliceOfficerUser(),
            _ => new ComplainantUser()
        };

        return Ok(new UserProfileDto
        {
            UserId = reader.GetInt32(0),
            ClerkUserId = reader.GetString(1),
            AreaId = reader.IsDBNull(2) ? null : reader.GetInt32(2),
            AreaName = reader.IsDBNull(3) ? null : reader.GetString(3),
            StationName = reader.IsDBNull(4) ? null : reader.GetString(4),
            FullName = reader.GetString(5),
            Cnic = reader.IsDBNull(6) ? null : reader.GetString(6),
            Phone = reader.IsDBNull(7) ? null : reader.GetString(7),
            Email = reader.GetString(8),
            Role = role,
            BadgeNumber = reader.IsDBNull(10) ? null : reader.GetString(10),
            Rank = reader.IsDBNull(11) ? null : reader.GetString(11),
            CreatedAt = reader.GetDateTime(12),
            DashboardSections = domainUser.GetDashboardSections()
        });
    }

    [HttpPost("onboarding")]
    public async Task<ActionResult<UserProfileDto>> CompleteOnboarding([FromBody] OnboardingRequest request)
    {
        if (!AllowedRoles.Contains(request.Role))
        {
            return BadRequest(new { message = "Role must be Complainant, Mukhbir, or PoliceOfficer." });
        }

        if (request.Role == "PoliceOfficer" &&
            (string.IsNullOrWhiteSpace(request.BadgeNumber) || string.IsNullOrWhiteSpace(request.Rank)))
        {
            return BadRequest(new { message = "BadgeNumber and Rank are required for PoliceOfficer." });
        }

        await using var connection = _dbFactory.CreateConnection();
        await connection.OpenAsync();
        await using var transaction = (SqlTransaction)await connection.BeginTransactionAsync();

        try
        {
            // Verify area exists and fetch station name
            const string areaSql = @"
                SELECT AreaName, StationName
                FROM dbo.Areas
                WHERE AreaId = @AreaId;";
            string? areaName = null;
            string? defaultStationName = null;

            await using (var areaCmd = new SqlCommand(areaSql, connection, transaction))
            {
                areaCmd.Parameters.AddWithValue("@AreaId", request.AreaId);
                await using var areaReader = await areaCmd.ExecuteReaderAsync();
                if (!await areaReader.ReadAsync())
                {
                    return BadRequest(new { message = "Selected AreaId does not exist." });
                }
                areaName = areaReader.GetString(0);
                defaultStationName = areaReader.GetString(1);
            }

            // Check if ClerkUserId is already registered
            const string existingSql = @"
                SELECT COUNT(1) FROM dbo.Users WHERE ClerkUserId = @ClerkUserId;";
            await using (var existingCmd = new SqlCommand(existingSql, connection, transaction))
            {
                existingCmd.Parameters.AddWithValue("@ClerkUserId", request.ClerkUserId.Trim());
                var count = (int)(await existingCmd.ExecuteScalarAsync() ?? 0);
                if (count > 0)
                {
                    return Conflict(new { message = "This Clerk user has already completed onboarding." });
                }
            }

            // Enforce max 10 active Mukhbirs per area (Proposal FR-03)
            if (request.Role == "Mukhbir")
            {
                const string mukhbirCountSql = @"
                    SELECT COUNT(1)
                    FROM dbo.Users
                    WHERE AreaId = @AreaId AND Role = N'Mukhbir' AND IsActive = 1;";
                await using var countCmd = new SqlCommand(mukhbirCountSql, connection, transaction);
                countCmd.Parameters.AddWithValue("@AreaId", request.AreaId);
                var mukhbirCount = (int)(await countCmd.ExecuteScalarAsync() ?? 0);
                if (mukhbirCount >= 10)
                {
                    return Conflict(new { message = "This area has reached the maximum limit of 10 registered Mukhbirs." });
                }
            }

            const string insertUserSql = @"
                INSERT INTO dbo.Users (ClerkUserId, AreaId, FullName, CNIC, Phone, Email, Role)
                OUTPUT INSERTED.UserId, INSERTED.CreatedAt
                VALUES (@ClerkUserId, @AreaId, @FullName, @CNIC, @Phone, @Email, @Role);";

            int userId;
            DateTime createdAt;

            await using (var insertUserCmd = new SqlCommand(insertUserSql, connection, transaction))
            {
                insertUserCmd.Parameters.AddWithValue("@ClerkUserId", request.ClerkUserId.Trim());
                insertUserCmd.Parameters.AddWithValue("@AreaId", request.AreaId);
                insertUserCmd.Parameters.AddWithValue("@FullName", request.FullName.Trim());
                insertUserCmd.Parameters.AddWithValue("@CNIC", request.Cnic.Trim());
                insertUserCmd.Parameters.AddWithValue("@Phone", request.Phone.Trim());
                insertUserCmd.Parameters.AddWithValue("@Email", request.Email.Trim());
                insertUserCmd.Parameters.AddWithValue("@Role", request.Role);

                await using var userReader = await insertUserCmd.ExecuteReaderAsync();
                await userReader.ReadAsync();
                userId = userReader.GetInt32(0);
                createdAt = userReader.GetDateTime(1);
            }

            string? officerStation = null;
            if (request.Role == "PoliceOfficer")
            {
                officerStation = string.IsNullOrWhiteSpace(request.StationName)
                    ? defaultStationName
                    : request.StationName.Trim();

                const string insertOfficerSql = @"
                    INSERT INTO dbo.PoliceOfficers (UserId, AreaId, BadgeNumber, Rank, StationName)
                    VALUES (@UserId, @AreaId, @BadgeNumber, @Rank, @StationName);";

                await using var officerCmd = new SqlCommand(insertOfficerSql, connection, transaction);
                officerCmd.Parameters.AddWithValue("@UserId", userId);
                officerCmd.Parameters.AddWithValue("@AreaId", request.AreaId);
                officerCmd.Parameters.AddWithValue("@BadgeNumber", request.BadgeNumber!.Trim());
                officerCmd.Parameters.AddWithValue("@Rank", request.Rank!.Trim());
                officerCmd.Parameters.AddWithValue("@StationName", officerStation!);

                await officerCmd.ExecuteNonQueryAsync();
            }

            await transaction.CommitAsync();

            DomainUser domainUser = request.Role switch
            {
                "Mukhbir" => new MukhbirUser(),
                "PoliceOfficer" => new PoliceOfficerUser(),
                _ => new ComplainantUser()
            };

            var profile = new UserProfileDto
            {
                UserId = userId,
                ClerkUserId = request.ClerkUserId.Trim(),
                AreaId = request.AreaId,
                AreaName = areaName,
                StationName = officerStation ?? defaultStationName,
                FullName = request.FullName.Trim(),
                Cnic = request.Cnic.Trim(),
                Phone = request.Phone.Trim(),
                Email = request.Email.Trim(),
                Role = request.Role,
                BadgeNumber = request.Role == "PoliceOfficer" ? request.BadgeNumber!.Trim() : null,
                Rank = request.Role == "PoliceOfficer" ? request.Rank!.Trim() : null,
                CreatedAt = createdAt,
                DashboardSections = domainUser.GetDashboardSections()
            };

            return CreatedAtAction(nameof(GetMe), new { clerkUserId = profile.ClerkUserId }, profile);
        }
        catch (SqlException ex) when (ex.Number is 2601 or 2627)
        {
            await transaction.RollbackAsync();
            return Conflict(new { message = "A record with this ClerkUserId or BadgeNumber already exists." });
        }
        catch (Exception)
        {
            await transaction.RollbackAsync();
            throw;
        }
    }
}
