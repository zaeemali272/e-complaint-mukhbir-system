using System.ComponentModel.DataAnnotations;

namespace EComplaint.Api.Models;

public class AreaDto
{
    public int AreaId { get; set; }
    public string AreaName { get; set; } = string.Empty;
    public string StationName { get; set; } = string.Empty;
    public string StationAddress { get; set; } = string.Empty;
}

public class UserProfileDto
{
    public int UserId { get; set; }
    public string ClerkUserId { get; set; } = string.Empty;
    public int? AreaId { get; set; }
    public string? AreaName { get; set; }
    public string? StationName { get; set; }
    public string FullName { get; set; } = string.Empty;
    public string? Cnic { get; set; }
    public string? Phone { get; set; }
    public string Email { get; set; } = string.Empty;
    public string Role { get; set; } = string.Empty;
    public string? BadgeNumber { get; set; }
    public string? Rank { get; set; }
    public DateTime CreatedAt { get; set; }
    public string[] DashboardSections { get; set; } = [];
}

public class OnboardingRequest
{
    [Required]
    public string ClerkUserId { get; set; } = string.Empty;

    [Required]
    [MinLength(3)]
    public string FullName { get; set; } = string.Empty;

    [Required]
    public string Cnic { get; set; } = string.Empty;

    [Required]
    public string Phone { get; set; } = string.Empty;

    [Required]
    [EmailAddress]
    public string Email { get; set; } = string.Empty;

    [Required]
    public int AreaId { get; set; }

    [Required]
    public string Role { get; set; } = string.Empty;

    public string? BadgeNumber { get; set; }
    public string? Rank { get; set; }
    public string? StationName { get; set; }
}

/// <summary>
/// OOP Domain Hierarchy (Proposal Section 6.1)
/// </summary>
public abstract class DomainUser
{
    public int UserId { get; set; }
    public string ClerkUserId { get; set; } = string.Empty;
    public string FullName { get; set; } = string.Empty;
    public string? Cnic { get; set; }
    public string? Phone { get; set; }
    public string Email { get; set; } = string.Empty;
    public int? AreaId { get; set; }
    public abstract string RoleName { get; }
    public abstract string[] GetDashboardSections();
}

public class ComplainantUser : DomainUser
{
    public override string RoleName => "Complainant";
    public override string[] GetDashboardSections() =>
        ["Guided Chat Complaint Intake", "My Complaints & Live Tracking"];
}

public class MukhbirUser : DomainUser
{
    public override string RoleName => "Mukhbir";
    public override string[] GetDashboardSections() =>
        ["Area-Filtered Verification Queue", "Verification Decision History"];
}

public class PoliceOfficerUser : DomainUser
{
    public string BadgeNumber { get; set; } = string.Empty;
    public string Rank { get; set; } = string.Empty;
    public string StationName { get; set; } = string.Empty;
    public override string RoleName => "PoliceOfficer";
    public override string[] GetDashboardSections() =>
        ["Verified Complaints & FIR Registration", "Station Visit Scheduling & Reminders"];
}
