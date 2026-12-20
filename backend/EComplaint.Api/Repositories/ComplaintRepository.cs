using EComplaint.Api.Models;
using Microsoft.Data.SqlClient;

namespace EComplaint.Api.Repositories;

// Stage 2 repositories (additive). Same ADO.NET style as the original code:
// DatabaseConnectionFactory + parameterized SqlCommand, no ORM.

public interface IComplaintRepository
{
    Task<UserProfileDto?> GetUserByClerkIdAsync(string clerkUserId);
    Task<StaffAssignment?> GetAssignmentByEmailAsync(string email);
    Task<IReadOnlyList<CrimeCategoryDto>> GetCategoriesAsync();
    Task<int> InsertComplaintAsync(Complaint complaint);
    Task<Complaint?> GetComplaintAsync(int complaintId);
    Task<IReadOnlyList<Complaint>> GetComplaintsForComplainantAsync(int userId);
    Task<IReadOnlyList<Complaint>> GetComplaintsForAreaAsync(int? areaId, bool officerQueue);
    Task UpdateComplaintAsync(Complaint complaint);
    Task InsertFirRecordAsync(Complaint complaint);
    Task NotifyAsync(int userId, string type, string title, string message, int? complaintId);
    Task NotifyAreaStaffAsync(int areaId, string role, string type, string title, string message, int complaintId);
    Task<IReadOnlyList<NotificationDto>> GetNotificationsAsync(int userId);
    Task MarkNotificationsReadAsync(int userId);
    Task<IReadOnlyList<StaffAssignment>> GetAssignmentsAsync();
    Task<StaffAssignment> UpsertAssignmentAsync(StaffAssignmentRequest request);
    Task<bool> DeactivateAssignmentAsync(int assignmentId);
}

public class ComplaintRepository : IComplaintRepository
{
    private readonly DatabaseConnectionFactory _dbFactory;

    public ComplaintRepository(DatabaseConnectionFactory dbFactory) => _dbFactory = dbFactory;

    private const string ComplaintSelect = @"
        SELECT c.ComplaintId, c.ComplainantId, cu.FullName, c.AreaId, a.AreaName,
               a.StationName, c.CatId, cat.CategoryName, c.Title, c.ChatSummary,
               c.Landmark, c.IncidentDateTime, c.EvidenceNote, c.Status,
               c.MukhbirUserId, c.MukhbirRemarks, c.MukhbirDecidedAt,
               c.OfficerUserId, c.OfficerRemarks, c.OfficerDecidedAt,
               c.FirNumber, c.FirRegisteredAt, c.VisitAt, c.VisitInstructions,
               c.CreatedAt, c.UpdatedAt
        FROM dbo.Complaints c
        JOIN dbo.Users cu ON cu.UserId = c.ComplainantId
        JOIN dbo.Areas a ON a.AreaId = c.AreaId
        JOIN dbo.CrimeCategories cat ON cat.CategoryId = c.CatId";

    public async Task<UserProfileDto?> GetUserByClerkIdAsync(string clerkUserId)
    {
        await using var connection = _dbFactory.CreateConnection();
        await connection.OpenAsync();
        const string sql = @"
            SELECT u.UserId, u.ClerkUserId, u.AreaId, a.AreaName, a.StationName,
                   u.FullName, u.CNIC, u.Phone, u.Email, u.Role, u.CreatedAt
            FROM dbo.Users u
            LEFT JOIN dbo.Areas a ON a.AreaId = u.AreaId
            WHERE u.ClerkUserId = @ClerkUserId AND u.IsActive = 1;";
        await using var command = new SqlCommand(sql, connection);
        command.Parameters.AddWithValue("@ClerkUserId", clerkUserId);
        await using var reader = await command.ExecuteReaderAsync();
        if (!await reader.ReadAsync()) return null;
        return new UserProfileDto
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
            Role = reader.GetString(9),
            CreatedAt = reader.GetDateTime(10)
        };
    }

    public async Task<StaffAssignment?> GetAssignmentByEmailAsync(string email)
    {
        await using var connection = _dbFactory.CreateConnection();
        await connection.OpenAsync();
        const string sql = @"
            SELECT sa.AssignmentId, sa.Email, sa.Role, sa.AreaId, a.AreaName,
                   sa.FullName, sa.BadgeNumber, sa.Rank, sa.IsActive, sa.CreatedAt
            FROM dbo.StaffAssignments sa
            LEFT JOIN dbo.Areas a ON a.AreaId = sa.AreaId
            WHERE sa.Email = @Email AND sa.IsActive = 1;";
        await using var command = new SqlCommand(sql, connection);
        command.Parameters.AddWithValue("@Email", email.Trim().ToLowerInvariant());
        await using var reader = await command.ExecuteReaderAsync();
        return await reader.ReadAsync() ? ReadAssignment(reader) : null;
    }

    public async Task<IReadOnlyList<CrimeCategoryDto>> GetCategoriesAsync()
    {
        var categories = new List<CrimeCategoryDto>();
        await using var connection = _dbFactory.CreateConnection();
        await connection.OpenAsync();
        const string sql = "SELECT CategoryId, CategoryName, Description FROM dbo.CrimeCategories ORDER BY CategoryId;";
        await using var command = new SqlCommand(sql, connection);
        await using var reader = await command.ExecuteReaderAsync();
        while (await reader.ReadAsync())
        {
            categories.Add(new CrimeCategoryDto
            {
                CategoryId = reader.GetInt32(0),
                Name = reader.GetString(1),
                Description = reader.IsDBNull(2) ? null : reader.GetString(2)
            });
        }
        return categories;
    }

    public async Task<int> InsertComplaintAsync(Complaint complaint)
    {
        await using var connection = _dbFactory.CreateConnection();
        await connection.OpenAsync();
        const string sql = @"
            INSERT INTO dbo.Complaints
                (ComplainantId, AreaId, CatId, IncidentDateTime, Landmark,
                 ChatSummary, Title, EvidenceNote, Status)
            OUTPUT INSERTED.ComplaintId
            VALUES (@ComplainantId, @AreaId, @CatId, @IncidentAt, @Landmark,
                    @Description, @Title, @EvidenceNote, N'PENDING_MUKHBIR');";
        await using var command = new SqlCommand(sql, connection);
        command.Parameters.AddWithValue("@ComplainantId", complaint.ComplainantUserId);
        command.Parameters.AddWithValue("@AreaId", complaint.AreaId);
        command.Parameters.AddWithValue("@CatId", complaint.CategoryId);
        command.Parameters.AddWithValue("@IncidentAt", complaint.IncidentAt);
        command.Parameters.AddWithValue("@Landmark", complaint.IncidentLocation);
        command.Parameters.AddWithValue("@Description", complaint.Description);
        command.Parameters.AddWithValue("@Title", complaint.Title);
        command.Parameters.AddWithValue("@EvidenceNote", (object?)complaint.EvidenceNote ?? DBNull.Value);
        var id = (int)(await command.ExecuteScalarAsync() ?? 0);
        complaint.ComplaintId = id;
        return id;
    }

    public async Task<Complaint?> GetComplaintAsync(int complaintId)
    {
        await using var connection = _dbFactory.CreateConnection();
        await connection.OpenAsync();
        await using var command = new SqlCommand(
            ComplaintSelect + " WHERE c.ComplaintId = @ComplaintId;", connection);
        command.Parameters.AddWithValue("@ComplaintId", complaintId);
        await using var reader = await command.ExecuteReaderAsync();
        return await reader.ReadAsync() ? ReadComplaint(reader) : null;
    }

    public async Task<IReadOnlyList<Complaint>> GetComplaintsForComplainantAsync(int userId)
    {
        await using var connection = _dbFactory.CreateConnection();
        await connection.OpenAsync();
        await using var command = new SqlCommand(
            ComplaintSelect + " WHERE c.ComplainantId = @UserId ORDER BY c.CreatedAt DESC;", connection);
        command.Parameters.AddWithValue("@UserId", userId);
        return await ReadComplaintsAsync(command);
    }

    public async Task<IReadOnlyList<Complaint>> GetComplaintsForAreaAsync(int? areaId, bool officerQueue)
    {
        // Mukhbir sees own-area queue/history; officer sees verified onwards.
        // areaId null = dual Staff lab account (all areas).
        var sql = ComplaintSelect + @"
            WHERE (@AreaId IS NULL OR c.AreaId = @AreaId)
              AND (@OfficerQueue = 0 OR c.Status NOT IN (N'PENDING_MUKHBIR', N'REJECTED_BY_MUKHBIR'))
            ORDER BY CASE WHEN c.Status IN (N'PENDING_MUKHBIR', N'VERIFIED') THEN 0 ELSE 1 END,
                     c.CreatedAt DESC;";
        await using var connection = _dbFactory.CreateConnection();
        await connection.OpenAsync();
        await using var command = new SqlCommand(sql, connection);
        command.Parameters.AddWithValue("@AreaId", (object?)areaId ?? DBNull.Value);
        command.Parameters.AddWithValue("@OfficerQueue", officerQueue ? 1 : 0);
        return await ReadComplaintsAsync(command);
    }

    public async Task UpdateComplaintAsync(Complaint complaint)
    {
        await using var connection = _dbFactory.CreateConnection();
        await connection.OpenAsync();
        const string sql = @"
            UPDATE dbo.Complaints SET
                Status = @Status,
                MukhbirUserId = @MukhbirUserId, MukhbirRemarks = @MukhbirRemarks,
                MukhbirDecidedAt = @MukhbirDecidedAt,
                OfficerUserId = @OfficerUserId, OfficerRemarks = @OfficerRemarks,
                OfficerDecidedAt = @OfficerDecidedAt,
                FirNumber = @FirNumber, FirRegisteredAt = @FirRegisteredAt,
                VisitAt = @VisitAt, VisitInstructions = @VisitInstructions,
                UpdatedAt = SYSUTCDATETIME()
            WHERE ComplaintId = @ComplaintId;";
        await using var command = new SqlCommand(sql, connection);
        command.Parameters.AddWithValue("@Status", complaint.StatusValue);
        command.Parameters.AddWithValue("@MukhbirUserId", (object?)complaint.MukhbirUserId ?? DBNull.Value);
        command.Parameters.AddWithValue("@MukhbirRemarks", (object?)complaint.MukhbirRemarks ?? DBNull.Value);
        command.Parameters.AddWithValue("@MukhbirDecidedAt", (object?)complaint.MukhbirDecidedAt ?? DBNull.Value);
        command.Parameters.AddWithValue("@OfficerUserId", (object?)complaint.OfficerUserId ?? DBNull.Value);
        command.Parameters.AddWithValue("@OfficerRemarks", (object?)complaint.OfficerRemarks ?? DBNull.Value);
        command.Parameters.AddWithValue("@OfficerDecidedAt", (object?)complaint.OfficerDecidedAt ?? DBNull.Value);
        command.Parameters.AddWithValue("@FirNumber", (object?)complaint.FirNumber ?? DBNull.Value);
        command.Parameters.AddWithValue("@FirRegisteredAt", (object?)complaint.FirRegisteredAt ?? DBNull.Value);
        command.Parameters.AddWithValue("@VisitAt", (object?)complaint.VisitAt ?? DBNull.Value);
        command.Parameters.AddWithValue("@VisitInstructions", (object?)complaint.VisitInstructions ?? DBNull.Value);
        command.Parameters.AddWithValue("@ComplaintId", complaint.ComplaintId);
        await command.ExecuteNonQueryAsync();
    }

    public async Task InsertFirRecordAsync(Complaint complaint)
    {
        // Keep the original FIRS table populated alongside the complaint row.
        await using var connection = _dbFactory.CreateConnection();
        await connection.OpenAsync();
        const string sql = @"
            INSERT INTO dbo.FIRS (FirNumber, ComplaintId, VerifiedByMukhbirId, StationInstruction)
            VALUES (@FirNumber, @ComplaintId, @VerifiedByMukhbirId, @StationInstruction);";
        await using var command = new SqlCommand(sql, connection);
        command.Parameters.AddWithValue("@FirNumber", complaint.FirNumber!);
        command.Parameters.AddWithValue("@ComplaintId", complaint.ComplaintId);
        command.Parameters.AddWithValue("@VerifiedByMukhbirId",
            (object?)complaint.MukhbirUserId ?? DBNull.Value);
        command.Parameters.AddWithValue("@StationInstruction",
            (object?)complaint.OfficerRemarks ?? DBNull.Value);
        await command.ExecuteNonQueryAsync();
    }

    public async Task NotifyAsync(int userId, string type, string title, string message, int? complaintId)
    {
        await using var connection = _dbFactory.CreateConnection();
        await connection.OpenAsync();
        const string sql = @"
            INSERT INTO dbo.Notifications (UserId, Type, Title, Message, ComplaintId)
            VALUES (@UserId, @Type, @Title, @Message, @ComplaintId);";
        await using var command = new SqlCommand(sql, connection);
        command.Parameters.AddWithValue("@UserId", userId);
        command.Parameters.AddWithValue("@Type", type);
        command.Parameters.AddWithValue("@Title", title);
        command.Parameters.AddWithValue("@Message", message);
        command.Parameters.AddWithValue("@ComplaintId", (object?)complaintId ?? DBNull.Value);
        await command.ExecuteNonQueryAsync();
    }

    public async Task NotifyAreaStaffAsync(int areaId, string role, string type,
        string title, string message, int complaintId)
    {
        // Notify staff profile rows in the precinct plus assignment holders
        // who already have a profile (matched by email).
        await using var connection = _dbFactory.CreateConnection();
        await connection.OpenAsync();
        const string sql = @"
            INSERT INTO dbo.Notifications (UserId, Type, Title, Message, ComplaintId)
            SELECT DISTINCT u.UserId, @Type, @Title, @Message, @ComplaintId
            FROM dbo.Users u
            LEFT JOIN dbo.StaffAssignments sa ON sa.Email = u.Email AND sa.IsActive = 1
            WHERE u.IsActive = 1 AND (
                (u.Role = @Role AND u.AreaId = @AreaId)
                OR sa.Role = N'Staff'
                OR (sa.Role = @Role AND sa.AreaId = @AreaId));";
        await using var command = new SqlCommand(sql, connection);
        command.Parameters.AddWithValue("@Type", type);
        command.Parameters.AddWithValue("@Title", title);
        command.Parameters.AddWithValue("@Message", message);
        command.Parameters.AddWithValue("@ComplaintId", complaintId);
        command.Parameters.AddWithValue("@Role", role);
        command.Parameters.AddWithValue("@AreaId", areaId);
        await command.ExecuteNonQueryAsync();
    }

    public async Task<IReadOnlyList<NotificationDto>> GetNotificationsAsync(int userId)
    {
        var notifications = new List<NotificationDto>();
        await using var connection = _dbFactory.CreateConnection();
        await connection.OpenAsync();
        const string sql = @"
            SELECT NotificationId, Type, Title, Message, ComplaintId, IsRead, CreatedAt
            FROM dbo.Notifications WHERE UserId = @UserId
            ORDER BY CreatedAt DESC;";
        await using var command = new SqlCommand(sql, connection);
        command.Parameters.AddWithValue("@UserId", userId);
        await using var reader = await command.ExecuteReaderAsync();
        while (await reader.ReadAsync())
        {
            notifications.Add(new NotificationDto
            {
                NotificationId = reader.GetInt32(0),
                Type = reader.GetString(1),
                Title = reader.GetString(2),
                Message = reader.GetString(3),
                ComplaintId = reader.IsDBNull(4) ? null : reader.GetInt32(4),
                IsRead = reader.GetBoolean(5),
                CreatedAt = reader.GetDateTime(6)
            });
        }
        return notifications;
    }

    public async Task MarkNotificationsReadAsync(int userId)
    {
        await using var connection = _dbFactory.CreateConnection();
        await connection.OpenAsync();
        const string sql = "UPDATE dbo.Notifications SET IsRead = 1 WHERE UserId = @UserId AND IsRead = 0;";
        await using var command = new SqlCommand(sql, connection);
        command.Parameters.AddWithValue("@UserId", userId);
        await command.ExecuteNonQueryAsync();
    }

    public async Task<IReadOnlyList<StaffAssignment>> GetAssignmentsAsync()
    {
        var assignments = new List<StaffAssignment>();
        await using var connection = _dbFactory.CreateConnection();
        await connection.OpenAsync();
        const string sql = @"
            SELECT sa.AssignmentId, sa.Email, sa.Role, sa.AreaId, a.AreaName,
                   sa.FullName, sa.BadgeNumber, sa.Rank, sa.IsActive, sa.CreatedAt
            FROM dbo.StaffAssignments sa
            LEFT JOIN dbo.Areas a ON a.AreaId = sa.AreaId
            ORDER BY sa.CreatedAt DESC;";
        await using var command = new SqlCommand(sql, connection);
        await using var reader = await command.ExecuteReaderAsync();
        while (await reader.ReadAsync()) assignments.Add(ReadAssignment(reader));
        return assignments;
    }

    public async Task<StaffAssignment> UpsertAssignmentAsync(StaffAssignmentRequest request)
    {
        await using var connection = _dbFactory.CreateConnection();
        await connection.OpenAsync();
        const string sql = @"
            MERGE dbo.StaffAssignments AS target
            USING (SELECT @Email AS Email) AS source ON target.Email = source.Email
            WHEN MATCHED THEN UPDATE SET
                Role = @Role, AreaId = @AreaId, FullName = @FullName,
                BadgeNumber = @BadgeNumber, Rank = @Rank, IsActive = 1,
                UpdatedAt = SYSUTCDATETIME()
            WHEN NOT MATCHED THEN INSERT (Email, Role, AreaId, FullName, BadgeNumber, Rank)
                VALUES (@Email, @Role, @AreaId, @FullName, @BadgeNumber, @Rank);";
        await using (var command = new SqlCommand(sql, connection))
        {
            command.Parameters.AddWithValue("@Email", request.Email.Trim().ToLowerInvariant());
            command.Parameters.AddWithValue("@Role", request.Role);
            command.Parameters.AddWithValue("@AreaId", (object?)request.AreaId ?? DBNull.Value);
            command.Parameters.AddWithValue("@FullName", request.FullName.Trim());
            command.Parameters.AddWithValue("@BadgeNumber", (object?)request.BadgeNumber ?? DBNull.Value);
            command.Parameters.AddWithValue("@Rank", (object?)request.Rank ?? DBNull.Value);
            await command.ExecuteNonQueryAsync();
        }
        return (await GetAssignmentByEmailAsync(request.Email))!;
    }

    public async Task<bool> DeactivateAssignmentAsync(int assignmentId)
    {
        await using var connection = _dbFactory.CreateConnection();
        await connection.OpenAsync();
        const string sql = @"
            UPDATE dbo.StaffAssignments
            SET IsActive = 0, UpdatedAt = SYSUTCDATETIME()
            WHERE AssignmentId = @AssignmentId AND IsActive = 1;";
        await using var command = new SqlCommand(sql, connection);
        command.Parameters.AddWithValue("@AssignmentId", assignmentId);
        return await command.ExecuteNonQueryAsync() > 0;
    }

    private static async Task<IReadOnlyList<Complaint>> ReadComplaintsAsync(SqlCommand command)
    {
        var complaints = new List<Complaint>();
        await using var reader = await command.ExecuteReaderAsync();
        while (await reader.ReadAsync()) complaints.Add(ReadComplaint(reader));
        return complaints;
    }

    private static Complaint ReadComplaint(SqlDataReader reader)
    {
        var complaint = new Complaint
        {
            ComplaintId = reader.GetInt32(0),
            ComplainantUserId = reader.GetInt32(1),
            ComplainantName = reader.GetString(2),
            AreaId = reader.GetInt32(3),
            AreaName = reader.GetString(4),
            StationName = reader.GetString(5),
            CategoryId = reader.GetInt32(6),
            CategoryName = reader.GetString(7),
            Title = reader.IsDBNull(8) ? string.Empty : reader.GetString(8),
            Description = reader.IsDBNull(9) ? string.Empty : reader.GetString(9),
            IncidentLocation = reader.IsDBNull(10) ? string.Empty : reader.GetString(10),
            IncidentAt = reader.GetDateTime(11),
            EvidenceNote = reader.IsDBNull(12) ? null : reader.GetString(12),
            MukhbirUserId = reader.IsDBNull(14) ? null : reader.GetInt32(14),
            MukhbirRemarks = reader.IsDBNull(15) ? null : reader.GetString(15),
            MukhbirDecidedAt = reader.IsDBNull(16) ? null : reader.GetDateTime(16),
            OfficerUserId = reader.IsDBNull(17) ? null : reader.GetInt32(17),
            OfficerRemarks = reader.IsDBNull(18) ? null : reader.GetString(18),
            OfficerDecidedAt = reader.IsDBNull(19) ? null : reader.GetDateTime(19),
            FirNumber = reader.IsDBNull(20) ? null : reader.GetString(20),
            FirRegisteredAt = reader.IsDBNull(21) ? null : reader.GetDateTime(21),
            VisitAt = reader.IsDBNull(22) ? null : reader.GetDateTime(22),
            VisitInstructions = reader.IsDBNull(23) ? null : reader.GetString(23),
            CreatedAt = reader.GetDateTime(24),
            UpdatedAt = reader.GetDateTime(25)
        };
        complaint.RestoreStatus(reader.GetString(13));
        return complaint;
    }

    private static StaffAssignment ReadAssignment(SqlDataReader reader) => new()
    {
        AssignmentId = reader.GetInt32(0),
        Email = reader.GetString(1),
        Role = reader.GetString(2),
        AreaId = reader.IsDBNull(3) ? null : reader.GetInt32(3),
        AreaName = reader.IsDBNull(4) ? null : reader.GetString(4),
        FullName = reader.GetString(5),
        BadgeNumber = reader.IsDBNull(6) ? null : reader.GetString(6),
        Rank = reader.IsDBNull(7) ? null : reader.GetString(7),
        IsActive = reader.GetBoolean(8),
        CreatedAt = reader.GetDateTime(9)
    };
}
