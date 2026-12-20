using EComplaint.Api.Models;
using EComplaint.Api.Repositories;
using EComplaint.Api.Services;
using Microsoft.AspNetCore.Mvc;

namespace EComplaint.Api.Controllers;

// Stage 2 supporting endpoints (additive), matching live route names:
//   GET /api/categories, GET /api/notifications, POST /api/notifications/read,
//   admin staff assignments under /api/admin/staff-assignments.

[ApiController]
[Route("api/[controller]")]
public class CategoriesController : ControllerBase
{
    private readonly IComplaintRepository _repository;

    public CategoriesController(IComplaintRepository repository) => _repository = repository;

    [HttpGet]
    public async Task<ActionResult<IReadOnlyList<CrimeCategoryDto>>> GetCategories()
        => Ok(await _repository.GetCategoriesAsync());
}

[ApiController]
[Route("api/[controller]")]
public class NotificationsController : ControllerBase
{
    private readonly IComplaintService _service;
    private readonly IComplaintRepository _repository;

    public NotificationsController(IComplaintService service, IComplaintRepository repository)
    {
        _service = service;
        _repository = repository;
    }

    [HttpGet]
    public async Task<ActionResult<IReadOnlyList<NotificationDto>>> GetNotifications()
    {
        try
        {
            var caller = await ResolveCallerAsync();
            return Ok(await _repository.GetNotificationsAsync(caller.Profile.UserId));
        }
        catch (ServiceException ex)
        {
            return StatusCode(ex.StatusCode, new { message = ex.Message });
        }
    }

    [HttpPost("read")]
    public async Task<IActionResult> MarkRead()
    {
        try
        {
            var caller = await ResolveCallerAsync();
            await _repository.MarkNotificationsReadAsync(caller.Profile.UserId);
            return Ok(new { message = "Notifications marked as read." });
        }
        catch (ServiceException ex)
        {
            return StatusCode(ex.StatusCode, new { message = ex.Message });
        }
    }

    private Task<CallerContext> ResolveCallerAsync() => _service.ResolveCallerAsync(
        Request.Headers["X-Clerk-User-Id"].FirstOrDefault(),
        Request.Headers["X-User-Email"].FirstOrDefault());
}

/// <summary>
/// Higher-authority assignment desk: binds an email to Mukhbir / Police
/// Officer role + precinct. Password + OTP stay with Clerk; this API only
/// stores the assignment. Guarded by Admin:ApiKey config (X-Admin-Key
/// header); with no key configured the endpoints refuse to run.
/// </summary>
[ApiController]
[Route("api/admin/staff-assignments")]
public class AdminStaffAssignmentsController : ControllerBase
{
    private static readonly HashSet<string> AllowedRoles = new(StringComparer.Ordinal)
    {
        "Mukhbir", "PoliceOfficer", "Staff"
    };

    private readonly IComplaintRepository _repository;
    private readonly IConfiguration _configuration;

    public AdminStaffAssignmentsController(
        IComplaintRepository repository, IConfiguration configuration)
    {
        _repository = repository;
        _configuration = configuration;
    }

    [HttpGet]
    public async Task<ActionResult<IReadOnlyList<StaffAssignment>>> GetAssignments()
    {
        if (!IsAdminAuthorized(out var error)) return error!;
        return Ok(await _repository.GetAssignmentsAsync());
    }

    [HttpPost]
    public async Task<ActionResult<StaffAssignment>> AssignStaff(
        [FromBody] StaffAssignmentRequest request)
    {
        if (!IsAdminAuthorized(out var error)) return error!;
        if (!AllowedRoles.Contains(request.Role))
            return BadRequest(new { message = "Role must be Mukhbir, PoliceOfficer, or Staff." });
        if (request.Role != "Staff" && request.AreaId is null)
            return BadRequest(new { message = "AreaId (precinct) is required for Mukhbir and PoliceOfficer." });
        if (request.Role == "PoliceOfficer" &&
            (string.IsNullOrWhiteSpace(request.BadgeNumber) || string.IsNullOrWhiteSpace(request.Rank)))
            return BadRequest(new { message = "BadgeNumber and Rank are required for PoliceOfficer." });

        var assignment = await _repository.UpsertAssignmentAsync(request);
        return Ok(assignment);
    }

    [HttpDelete("{id:int}")]
    public async Task<IActionResult> DeactivateAssignment(int id)
    {
        if (!IsAdminAuthorized(out var error)) return error!;
        var deactivated = await _repository.DeactivateAssignmentAsync(id);
        return deactivated
            ? Ok(new { message = "Assignment deactivated." })
            : NotFound(new { message = "Active assignment not found." });
    }

    private bool IsAdminAuthorized(out ActionResult? error)
    {
        var configuredKey = _configuration["Admin:ApiKey"];
        if (string.IsNullOrWhiteSpace(configuredKey))
        {
            error = StatusCode(503, new
            {
                message = "Admin API key is not configured. Set Admin:ApiKey in appsettings.Development.json."
            });
            return false;
        }
        if (Request.Headers["X-Admin-Key"].FirstOrDefault() != configuredKey)
        {
            error = Unauthorized(new { message = "Valid X-Admin-Key header is required." });
            return false;
        }
        error = null;
        return true;
    }
}
