using EComplaint.Api.Models;
using EComplaint.Api.Repositories;

namespace EComplaint.Api.Services;

// Stage 2 business rules (additive): precinct lock, area scoping, workflow
// notifications. Controllers stay thin; state transitions live on Complaint.

public class ServiceException : Exception
{
    public int StatusCode { get; }
    public ServiceException(int statusCode, string message) : base(message)
        => StatusCode = statusCode;
}

/// <summary>Who is calling: profile row plus optional staff assignment.</summary>
public class CallerContext
{
    public required UserProfileDto Profile { get; init; }
    public StaffAssignment? Assignment { get; init; }

    public bool CanActAsMukhbir(int areaId) =>
        Assignment?.CanActAsMukhbir(areaId) == true
        || (Profile.Role == "Mukhbir" && Profile.AreaId == areaId);

    public bool CanActAsOfficer(int areaId) =>
        Assignment?.CanActAsOfficer(areaId) == true
        || (Profile.Role == "PoliceOfficer" && Profile.AreaId == areaId);

    public int? MukhbirQueueArea =>
        Assignment?.Role == "Staff" ? null
        : Assignment?.Role == "Mukhbir" ? Assignment.AreaId
        : Profile.Role == "Mukhbir" ? Profile.AreaId : -1;

    public int? OfficerQueueArea =>
        Assignment?.Role == "Staff" ? null
        : Assignment?.Role == "PoliceOfficer" ? Assignment.AreaId
        : Profile.Role == "PoliceOfficer" ? Profile.AreaId : -1;
}

public interface IComplaintService
{
    Task<CallerContext> ResolveCallerAsync(string? clerkUserId, string? email);
    Task<Complaint> FileComplaintAsync(CallerContext caller, CreateComplaintRequest request);
    Task<IReadOnlyList<Complaint>> ListComplaintsAsync(CallerContext caller, string? queue);
    Task<Complaint> GetComplaintAsync(CallerContext caller, int complaintId);
    Task<Complaint> MukhbirDecisionAsync(CallerContext caller, int complaintId, MukhbirDecisionRequest request);
    Task<Complaint> OfficerDecisionAsync(CallerContext caller, int complaintId, OfficerDecisionRequest request);
}

public class ComplaintService : IComplaintService
{
    private readonly IComplaintRepository _repository;

    public ComplaintService(IComplaintRepository repository) => _repository = repository;

    public async Task<CallerContext> ResolveCallerAsync(string? clerkUserId, string? email)
    {
        if (string.IsNullOrWhiteSpace(clerkUserId))
            throw new ServiceException(401, "X-Clerk-User-Id header is required.");
        var profile = await _repository.GetUserByClerkIdAsync(clerkUserId.Trim())
            ?? throw new ServiceException(404, "User profile not found. Complete onboarding first.");
        var assignmentEmail = !string.IsNullOrWhiteSpace(email) ? email : profile.Email;
        var assignment = await _repository.GetAssignmentByEmailAsync(assignmentEmail);
        return new CallerContext { Profile = profile, Assignment = assignment };
    }

    public async Task<Complaint> FileComplaintAsync(CallerContext caller, CreateComplaintRequest request)
    {
        // Precinct lock: complaint area always comes from the citizen profile,
        // never from the request body (mirrors the live system).
        var areaId = caller.Profile.AreaId
            ?? throw new ServiceException(400, "Citizen profile has no precinct area assigned.");

        var complaint = new Complaint
        {
            ComplainantUserId = caller.Profile.UserId,
            AreaId = areaId,
            CategoryId = request.CategoryId,
            Title = request.Title.Trim(),
            Description = request.Description.Trim(),
            IncidentLocation = request.IncidentLocation.Trim(),
            IncidentAt = request.IncidentAt,
            EvidenceNote = request.EvidenceNote
        };
        await _repository.InsertComplaintAsync(complaint);
        await _repository.NotifyAreaStaffAsync(areaId, "Mukhbir", "COMPLAINT_FILED",
            "New complaint awaiting verification",
            $"Complaint #{complaint.ComplaintId} \"{complaint.Title}\" needs Mukhbir verification.",
            complaint.ComplaintId);
        return (await _repository.GetComplaintAsync(complaint.ComplaintId))!;
    }

    public async Task<IReadOnlyList<Complaint>> ListComplaintsAsync(CallerContext caller, string? queue)
    {
        return queue?.ToLowerInvariant() switch
        {
            "mukhbir" => caller.MukhbirQueueArea == -1
                ? throw new ServiceException(403, "Mukhbir access required.")
                : await _repository.GetComplaintsForAreaAsync(caller.MukhbirQueueArea, officerQueue: false),
            "officer" => caller.OfficerQueueArea == -1
                ? throw new ServiceException(403, "Police Officer access required.")
                : await _repository.GetComplaintsForAreaAsync(caller.OfficerQueueArea, officerQueue: true),
            _ => await _repository.GetComplaintsForComplainantAsync(caller.Profile.UserId)
        };
    }

    public async Task<Complaint> GetComplaintAsync(CallerContext caller, int complaintId)
    {
        var complaint = await _repository.GetComplaintAsync(complaintId)
            ?? throw new ServiceException(404, "Complaint not found.");
        var allowed = complaint.ComplainantUserId == caller.Profile.UserId
            || caller.CanActAsMukhbir(complaint.AreaId)
            || caller.CanActAsOfficer(complaint.AreaId);
        if (!allowed) throw new ServiceException(403, "Complaint is outside your precinct.");
        return complaint;
    }

    public async Task<Complaint> MukhbirDecisionAsync(
        CallerContext caller, int complaintId, MukhbirDecisionRequest request)
    {
        var complaint = await _repository.GetComplaintAsync(complaintId)
            ?? throw new ServiceException(404, "Complaint not found.");
        if (!caller.CanActAsMukhbir(complaint.AreaId))
            throw new ServiceException(403, "Only the assigned area Mukhbir can decide this complaint.");

        try
        {
            switch (request.Decision.ToLowerInvariant())
            {
                case "approve":
                    complaint.ApproveByMukhbir(caller.Profile.UserId, request.Remarks);
                    break;
                case "reject":
                    if (string.IsNullOrWhiteSpace(request.Remarks))
                        throw new ServiceException(400, "Remarks are required when rejecting.");
                    complaint.RejectByMukhbir(caller.Profile.UserId, request.Remarks.Trim());
                    break;
                default:
                    throw new ServiceException(400, "Decision must be approve or reject.");
            }
        }
        catch (InvalidOperationException ex)
        {
            throw new ServiceException(409, ex.Message);
        }

        await _repository.UpdateComplaintAsync(complaint);
        await _repository.NotifyAsync(complaint.ComplainantUserId, "MUKHBIR_DECISION",
            complaint.Status == ComplaintStatus.Verified
                ? "Complaint verified by Mukhbir"
                : "Complaint rejected by Mukhbir",
            $"Complaint #{complaint.ComplaintId} is now {complaint.StatusValue}.",
            complaint.ComplaintId);
        if (complaint.Status == ComplaintStatus.Verified)
        {
            await _repository.NotifyAreaStaffAsync(complaint.AreaId, "PoliceOfficer",
                "COMPLAINT_VERIFIED", "Verified complaint awaiting FIR",
                $"Complaint #{complaint.ComplaintId} \"{complaint.Title}\" was verified by the Mukhbir.",
                complaint.ComplaintId);
        }
        return complaint;
    }

    public async Task<Complaint> OfficerDecisionAsync(
        CallerContext caller, int complaintId, OfficerDecisionRequest request)
    {
        var complaint = await _repository.GetComplaintAsync(complaintId)
            ?? throw new ServiceException(404, "Complaint not found.");
        if (!caller.CanActAsOfficer(complaint.AreaId))
            throw new ServiceException(403, "Only the assigned area Police Officer can decide this complaint.");

        var firRegistered = false;
        try
        {
            switch (request.Decision.ToLowerInvariant())
            {
                case "register_fir":
                    complaint.RegisterFir(caller.Profile.UserId, request.Remarks);
                    firRegistered = true;
                    break;
                case "reject":
                    if (string.IsNullOrWhiteSpace(request.Remarks))
                        throw new ServiceException(400, "Remarks are required when rejecting.");
                    complaint.RejectByOfficer(caller.Profile.UserId, request.Remarks.Trim());
                    break;
                case "schedule_visit":
                    if (request.VisitAt is null)
                        throw new ServiceException(400, "VisitAt is required to schedule a station visit.");
                    complaint.ScheduleVisit(caller.Profile.UserId, request.VisitAt.Value,
                        request.VisitInstructions);
                    break;
                default:
                    throw new ServiceException(400,
                        "Decision must be register_fir, reject, or schedule_visit.");
            }
        }
        catch (InvalidOperationException ex)
        {
            throw new ServiceException(409, ex.Message);
        }

        await _repository.UpdateComplaintAsync(complaint);
        if (firRegistered) await _repository.InsertFirRecordAsync(complaint);
        await _repository.NotifyAsync(complaint.ComplainantUserId, "OFFICER_DECISION",
            complaint.Status switch
            {
                ComplaintStatus.FirRegistered => $"FIR registered: {complaint.FirNumber}",
                ComplaintStatus.VisitScheduled => "Station visit scheduled",
                _ => "Complaint rejected by Police Officer"
            },
            $"Complaint #{complaint.ComplaintId} is now {complaint.StatusValue}.",
            complaint.ComplaintId);
        return complaint;
    }
}
