using EComplaint.Api.Models;
using EComplaint.Api.Services;
using Microsoft.AspNetCore.Mvc;

namespace EComplaint.Api.Controllers;

// Stage 2 endpoints, names matching the live Next.js API routes:
//   GET|POST /api/complaints, GET /api/complaints/{id},
//   POST /api/complaints/{id}/mukhbir-decision,
//   POST /api/complaints/{id}/officer-decision
// Caller identity for the lab API: X-Clerk-User-Id header (same convention as
// the original UsersController.GetMe) plus optional X-User-Email for the
// staff-assignment lookup.
[ApiController]
[Route("api/[controller]")]
public class ComplaintsController : ControllerBase
{
    private readonly IComplaintService _service;

    public ComplaintsController(IComplaintService service) => _service = service;

    [HttpPost]
    public async Task<ActionResult<Complaint>> CreateComplaint([FromBody] CreateComplaintRequest request)
    {
        try
        {
            var caller = await ResolveCallerAsync();
            var complaint = await _service.FileComplaintAsync(caller, request);
            return CreatedAtAction(nameof(GetComplaint), new { id = complaint.ComplaintId }, complaint);
        }
        catch (ServiceException ex)
        {
            return StatusCode(ex.StatusCode, new { message = ex.Message });
        }
    }

    [HttpGet]
    public async Task<ActionResult<IReadOnlyList<Complaint>>> GetComplaints([FromQuery] string? queue)
    {
        try
        {
            var caller = await ResolveCallerAsync();
            return Ok(await _service.ListComplaintsAsync(caller, queue));
        }
        catch (ServiceException ex)
        {
            return StatusCode(ex.StatusCode, new { message = ex.Message });
        }
    }

    [HttpGet("{id:int}")]
    public async Task<ActionResult<Complaint>> GetComplaint(int id)
    {
        try
        {
            var caller = await ResolveCallerAsync();
            return Ok(await _service.GetComplaintAsync(caller, id));
        }
        catch (ServiceException ex)
        {
            return StatusCode(ex.StatusCode, new { message = ex.Message });
        }
    }

    [HttpPost("{id:int}/mukhbir-decision")]
    public async Task<ActionResult<Complaint>> MukhbirDecision(
        int id, [FromBody] MukhbirDecisionRequest request)
    {
        try
        {
            var caller = await ResolveCallerAsync();
            return Ok(await _service.MukhbirDecisionAsync(caller, id, request));
        }
        catch (ServiceException ex)
        {
            return StatusCode(ex.StatusCode, new { message = ex.Message });
        }
    }

    [HttpPost("{id:int}/officer-decision")]
    public async Task<ActionResult<Complaint>> OfficerDecision(
        int id, [FromBody] OfficerDecisionRequest request)
    {
        try
        {
            var caller = await ResolveCallerAsync();
            return Ok(await _service.OfficerDecisionAsync(caller, id, request));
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
