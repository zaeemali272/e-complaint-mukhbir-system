using System.ComponentModel.DataAnnotations;

namespace EComplaint.Api.Models;

// Stage 2 (online FIR flow) domain model. Added additively alongside the
// original Stage 1 models in Stage1Models.cs, which are unchanged.

/// <summary>
/// Complaint lifecycle, values identical to the live Next.js API so both
/// backends speak the same language.
/// </summary>
public enum ComplaintStatus
{
    PendingMukhbir,
    Verified,
    RejectedByMukhbir,
    FirRegistered,
    RejectedByOfficer,
    VisitScheduled
}

public static class ComplaintStatusExtensions
{
    public static string ToDbValue(this ComplaintStatus status) => status switch
    {
        ComplaintStatus.PendingMukhbir => "PENDING_MUKHBIR",
        ComplaintStatus.Verified => "VERIFIED",
        ComplaintStatus.RejectedByMukhbir => "REJECTED_BY_MUKHBIR",
        ComplaintStatus.FirRegistered => "FIR_REGISTERED",
        ComplaintStatus.RejectedByOfficer => "REJECTED_BY_OFFICER",
        ComplaintStatus.VisitScheduled => "VISIT_SCHEDULED",
        _ => throw new ArgumentOutOfRangeException(nameof(status))
    };

    public static ComplaintStatus Parse(string value) => value switch
    {
        "PENDING_MUKHBIR" => ComplaintStatus.PendingMukhbir,
        "VERIFIED" => ComplaintStatus.Verified,
        "REJECTED_BY_MUKHBIR" => ComplaintStatus.RejectedByMukhbir,
        "FIR_REGISTERED" => ComplaintStatus.FirRegistered,
        "REJECTED_BY_OFFICER" => ComplaintStatus.RejectedByOfficer,
        "VISIT_SCHEDULED" => ComplaintStatus.VisitScheduled,
        _ => throw new ArgumentException($"Unknown complaint status '{value}'.", nameof(value))
    };
}

/// <summary>
/// Admin extends the original DomainUser hierarchy (inheritance): the higher
/// authority who assigns Mukhbir / Police Officer accounts by email + area.
/// </summary>
public class AdminUser : DomainUser
{
    public override string RoleName => "Admin";
    public override string[] GetDashboardSections() =>
        ["Staff Assignments", "All Areas Overview"];
}

/// <summary>
/// Authority-issued staff assignment. Password + OTP are handled by Clerk;
/// this record only binds an email to a role and precinct (area).
/// Role "Staff" is the single lab demo account holding both roles, all areas.
/// </summary>
public class StaffAssignment
{
    public int AssignmentId { get; set; }
    public string Email { get; set; } = string.Empty;
    public string Role { get; set; } = string.Empty; // Mukhbir | PoliceOfficer | Staff
    public int? AreaId { get; set; }
    public string? AreaName { get; set; }
    public string FullName { get; set; } = string.Empty;
    public string? BadgeNumber { get; set; }
    public string? Rank { get; set; }
    public bool IsActive { get; set; } = true;
    public DateTime CreatedAt { get; set; }

    public bool CanActAsMukhbir(int complaintAreaId) =>
        IsActive && (Role == "Staff" || (Role == "Mukhbir" && AreaId == complaintAreaId));

    public bool CanActAsOfficer(int complaintAreaId) =>
        IsActive && (Role == "Staff" || (Role == "PoliceOfficer" && AreaId == complaintAreaId));
}

/// <summary>
/// Complaint aggregate with encapsulated state transitions: status can only
/// change through these methods, each guarding its legal starting state.
/// </summary>
public class Complaint
{
    public int ComplaintId { get; set; }
    public int ComplainantUserId { get; set; }
    public string ComplainantName { get; set; } = string.Empty;
    public int AreaId { get; set; }
    public string AreaName { get; set; } = string.Empty;
    public string StationName { get; set; } = string.Empty;
    public int CategoryId { get; set; }
    public string CategoryName { get; set; } = string.Empty;
    public string Title { get; set; } = string.Empty;
    public string Description { get; set; } = string.Empty;
    public string IncidentLocation { get; set; } = string.Empty;
    public DateTime IncidentAt { get; set; }
    public string? EvidenceNote { get; set; }
    public ComplaintStatus Status { get; private set; } = ComplaintStatus.PendingMukhbir;
    public int? MukhbirUserId { get; set; }
    public string? MukhbirRemarks { get; set; }
    public DateTime? MukhbirDecidedAt { get; set; }
    public int? OfficerUserId { get; set; }
    public string? OfficerRemarks { get; set; }
    public DateTime? OfficerDecidedAt { get; set; }
    public string? FirNumber { get; set; }
    public DateTime? FirRegisteredAt { get; set; }
    public DateTime? VisitAt { get; set; }
    public string? VisitInstructions { get; set; }
    public DateTime CreatedAt { get; set; }
    public DateTime UpdatedAt { get; set; }

    public string StatusValue => Status.ToDbValue();

    public void RestoreStatus(string dbValue) => Status = ComplaintStatusExtensions.Parse(dbValue);

    public void ApproveByMukhbir(int mukhbirUserId, string? remarks)
    {
        EnsureStatus(ComplaintStatus.PendingMukhbir, "Mukhbir approval");
        MukhbirUserId = mukhbirUserId;
        MukhbirRemarks = remarks;
        MukhbirDecidedAt = DateTime.UtcNow;
        Status = ComplaintStatus.Verified;
    }

    public void RejectByMukhbir(int mukhbirUserId, string remarks)
    {
        EnsureStatus(ComplaintStatus.PendingMukhbir, "Mukhbir rejection");
        MukhbirUserId = mukhbirUserId;
        MukhbirRemarks = remarks;
        MukhbirDecidedAt = DateTime.UtcNow;
        Status = ComplaintStatus.RejectedByMukhbir;
    }

    public string RegisterFir(int officerUserId, string? remarks)
    {
        EnsureStatus(ComplaintStatus.Verified, "FIR registration");
        OfficerUserId = officerUserId;
        OfficerRemarks = remarks;
        OfficerDecidedAt = DateTime.UtcNow;
        FirRegisteredAt = DateTime.UtcNow;
        FirNumber = $"FIR-{AreaId}-{FirRegisteredAt.Value.Year}-{ComplaintId:D6}";
        Status = ComplaintStatus.FirRegistered;
        return FirNumber;
    }

    public void RejectByOfficer(int officerUserId, string remarks)
    {
        EnsureStatus(ComplaintStatus.Verified, "Officer rejection");
        OfficerUserId = officerUserId;
        OfficerRemarks = remarks;
        OfficerDecidedAt = DateTime.UtcNow;
        Status = ComplaintStatus.RejectedByOfficer;
    }

    public void ScheduleVisit(int officerUserId, DateTime visitAt, string? instructions)
    {
        if (Status is not (ComplaintStatus.Verified or ComplaintStatus.FirRegistered
            or ComplaintStatus.VisitScheduled))
        {
            throw new InvalidOperationException(
                $"Station visit cannot be scheduled while complaint is {StatusValue}.");
        }
        OfficerUserId = officerUserId;
        VisitAt = visitAt;
        VisitInstructions = instructions;
        Status = ComplaintStatus.VisitScheduled;
    }

    private void EnsureStatus(ComplaintStatus expected, string action)
    {
        if (Status != expected)
        {
            throw new InvalidOperationException(
                $"{action} requires status {expected.ToDbValue()}, complaint is {StatusValue}.");
        }
    }
}

public class CrimeCategoryDto
{
    public int CategoryId { get; set; }
    public string Name { get; set; } = string.Empty;
    public string? Description { get; set; }
}

public class CreateComplaintRequest
{
    [Required] public int CategoryId { get; set; }
    [Required, MinLength(3)] public string Title { get; set; } = string.Empty;
    [Required, MinLength(10)] public string Description { get; set; } = string.Empty;
    [Required] public string IncidentLocation { get; set; } = string.Empty;
    [Required] public DateTime IncidentAt { get; set; }
    public string? EvidenceNote { get; set; }
    // Accepted for API compatibility but IGNORED: precinct is locked to the
    // citizen profile area, exactly like the live system.
    public int? AreaId { get; set; }
}

public class MukhbirDecisionRequest
{
    [Required] public string Decision { get; set; } = string.Empty; // approve | reject
    public string? Remarks { get; set; }
}

public class OfficerDecisionRequest
{
    [Required] public string Decision { get; set; } = string.Empty; // register_fir | reject | schedule_visit
    public string? Remarks { get; set; }
    public DateTime? VisitAt { get; set; }
    public string? VisitInstructions { get; set; }
}

public class StaffAssignmentRequest
{
    [Required, EmailAddress] public string Email { get; set; } = string.Empty;
    [Required] public string Role { get; set; } = string.Empty; // Mukhbir | PoliceOfficer | Staff
    public int? AreaId { get; set; }
    [Required, MinLength(3)] public string FullName { get; set; } = string.Empty;
    public string? BadgeNumber { get; set; }
    public string? Rank { get; set; }
}

public class NotificationDto
{
    public int NotificationId { get; set; }
    public string Type { get; set; } = string.Empty;
    public string Title { get; set; } = string.Empty;
    public string Message { get; set; } = string.Empty;
    public int? ComplaintId { get; set; }
    public bool IsRead { get; set; }
    public DateTime CreatedAt { get; set; }
}
