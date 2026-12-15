create database EComplaintMukhbirDb;

USE EComplaintMukhbirDb;

-- 1. Areas
CREATE TABLE dbo.Areas (
    AreaId INT IDENTITY(1,1) PRIMARY KEY,
    AreaName NVARCHAR(120) NOT NULL UNIQUE,
    StationName NVARCHAR(150) NOT NULL,
    StationAddress NVARCHAR(300) NOT NULL,
    CreatedAt DATETIME2 NOT NULL DEFAULT SYSUTCDATETIME()
);
GO

-- 2. Users
CREATE TABLE dbo.Users (
    UserId INT IDENTITY(1,1) PRIMARY KEY,
    ClerkUserId NVARCHAR(128) NOT NULL UNIQUE,
    AreaId INT NULL REFERENCES dbo.Areas(AreaId),
    FullName NVARCHAR(150) NOT NULL,
    CNIC NVARCHAR(25) NULL,
    Phone NVARCHAR(30) NULL,
    Email NVARCHAR(255) NOT NULL,
    Role NVARCHAR(30) NOT NULL CHECK (Role IN (N'Complainant', N'Mukhbir', N'PoliceOfficer')),
    IsActive BIT NOT NULL DEFAULT 1,
    CreatedAt DATETIME2 NOT NULL DEFAULT SYSUTCDATETIME()
);
GO

-- 3. PoliceOfficers
CREATE TABLE dbo.PoliceOfficers (
    OfficerId INT IDENTITY(1,1) PRIMARY KEY,
    UserId INT NOT NULL UNIQUE REFERENCES dbo.Users(UserId),
    AreaId INT NULL REFERENCES dbo.Areas(AreaId),
    BadgeNumber NVARCHAR(50) NOT NULL UNIQUE,
    Rank NVARCHAR(80) NOT NULL,
    StationName NVARCHAR(150) NOT NULL,
    IsActive BIT NOT NULL DEFAULT 1,
    CreatedAt DATETIME2 NOT NULL DEFAULT SYSUTCDATETIME()
);
GO

-- 4. CrimeCategories
CREATE TABLE dbo.CrimeCategories (
    CategoryId INT IDENTITY(1,1) PRIMARY KEY,
    CategoryName NVARCHAR(100) NOT NULL UNIQUE,
    SeverityLevel NVARCHAR(30) NOT NULL DEFAULT N'Medium'
);
GO

-- 5. Complaints
CREATE TABLE dbo.Complaints (
    ComplaintId INT IDENTITY(1,1) PRIMARY KEY,
    ComplainantId INT NOT NULL REFERENCES dbo.Users(UserId),
    AreaId INT NOT NULL REFERENCES dbo.Areas(AreaId),
    CatId INT NOT NULL REFERENCES dbo.CrimeCategories(CategoryId),
    IncidentDateTime DATETIME2 NOT NULL,
    Landmark NVARCHAR(255) NULL,
    ChatSummary NVARCHAR(MAX) NULL,
    Status NVARCHAR(30) NOT NULL DEFAULT N'Pending'
        CHECK (Status IN (N'Pending', N'Complete')),
    CreatedAt DATETIME2 NOT NULL DEFAULT SYSUTCDATETIME()
);
GO

-- 6. ComplaintEvidence
CREATE TABLE dbo.ComplaintEvidence (
    EvidenceId INT IDENTITY(1,1) PRIMARY KEY,
    ComplaintId INT NOT NULL REFERENCES dbo.Complaints(ComplaintId) ON DELETE CASCADE,
    FilePath NVARCHAR(500) NOT NULL,
    FileType NVARCHAR(60) NULL,
    UploadedAt DATETIME2 NOT NULL DEFAULT SYSUTCDATETIME()
);
GO

-- 7. MukhbirNotifications
CREATE TABLE dbo.MukhbirNotifications (
    NotificationId INT IDENTITY(1,1) PRIMARY KEY,
    ComplaintId INT NOT NULL REFERENCES dbo.Complaints(ComplaintId) ON DELETE CASCADE,
    MukhbirUserId INT NOT NULL REFERENCES dbo.Users(UserId),
    ResponseStatus NVARCHAR(30) NOT NULL DEFAULT N'Pending'
        CHECK (ResponseStatus IN (N'Pending', N'Verified', N'Rejected', N'Flagged')),
    Remarks NVARCHAR(1000) NULL,
    RespondedAt DATETIME2 NULL,
    CreatedAt DATETIME2 NOT NULL DEFAULT SYSUTCDATETIME()
);
GO

-- 8. FIRS
CREATE TABLE dbo.FIRS (
    FirId INT IDENTITY(1,1) PRIMARY KEY,
    FirNumber NVARCHAR(60) NOT NULL UNIQUE,
    ComplaintId INT NOT NULL UNIQUE REFERENCES dbo.Complaints(ComplaintId),
    VerifiedByMukhbirId INT NULL REFERENCES dbo.Users(UserId),
    StationInstruction NVARCHAR(1000) NULL,
    RegisteredAt DATETIME2 NOT NULL DEFAULT SYSUTCDATETIME()
);
GO

-- 9. CaseSchedules
CREATE TABLE dbo.CaseSchedules (
    ScheduleId INT IDENTITY(1,1) PRIMARY KEY,
    FirId INT NOT NULL REFERENCES dbo.FIRS(FirId) ON DELETE CASCADE,
    AssignedOfficerId INT NOT NULL REFERENCES dbo.PoliceOfficers(OfficerId),
    ScheduledDateTime DATETIME2 NOT NULL,
    Type NVARCHAR(80) NOT NULL,
    CaseStatus NVARCHAR(20) NOT NULL DEFAULT N'Pending'
        CHECK (CaseStatus IN (N'Pending', N'Completed')),
    CreatedAt DATETIME2 NOT NULL DEFAULT SYSUTCDATETIME()
);
GO

-- 10. CaseReminders
CREATE TABLE dbo.CaseReminders (
    ReminderId INT IDENTITY(1,1) PRIMARY KEY,
    ScheduleId INT NOT NULL REFERENCES dbo.CaseSchedules(ScheduleId) ON DELETE CASCADE,
    NextReminderAt DATETIME2 NOT NULL,
    Count INT NOT NULL DEFAULT 0,
    Status NVARCHAR(30) NOT NULL DEFAULT N'Active',
    CreatedAt DATETIME2 NOT NULL DEFAULT SYSUTCDATETIME()
);
GO
