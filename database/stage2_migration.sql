-- Stage 2 additive migration: online FIR flow parity with the live system.
-- Run AFTER database/schema.sql (original 10 tables are kept untouched;
-- this script only adds columns/tables and widens the status check).
-- Safe to re-run: every change is guarded.

USE EComplaintMukhbirDb;
GO

-- CrimeCategories: description column used by the live categories API
IF COL_LENGTH('dbo.CrimeCategories', 'Description') IS NULL
    ALTER TABLE dbo.CrimeCategories ADD Description NVARCHAR(300) NULL;
GO

-- Complaints: Stage 2 fields (title/description reuse ChatSummary,
-- incident location reuses Landmark, as in the original schema)
IF COL_LENGTH('dbo.Complaints', 'Title') IS NULL
    ALTER TABLE dbo.Complaints ADD Title NVARCHAR(200) NULL;
IF COL_LENGTH('dbo.Complaints', 'EvidenceNote') IS NULL
    ALTER TABLE dbo.Complaints ADD EvidenceNote NVARCHAR(1000) NULL;
IF COL_LENGTH('dbo.Complaints', 'MukhbirUserId') IS NULL
    ALTER TABLE dbo.Complaints ADD MukhbirUserId INT NULL REFERENCES dbo.Users(UserId);
IF COL_LENGTH('dbo.Complaints', 'MukhbirRemarks') IS NULL
    ALTER TABLE dbo.Complaints ADD MukhbirRemarks NVARCHAR(1000) NULL;
IF COL_LENGTH('dbo.Complaints', 'MukhbirDecidedAt') IS NULL
    ALTER TABLE dbo.Complaints ADD MukhbirDecidedAt DATETIME2 NULL;
IF COL_LENGTH('dbo.Complaints', 'OfficerUserId') IS NULL
    ALTER TABLE dbo.Complaints ADD OfficerUserId INT NULL REFERENCES dbo.Users(UserId);
IF COL_LENGTH('dbo.Complaints', 'OfficerRemarks') IS NULL
    ALTER TABLE dbo.Complaints ADD OfficerRemarks NVARCHAR(1000) NULL;
IF COL_LENGTH('dbo.Complaints', 'OfficerDecidedAt') IS NULL
    ALTER TABLE dbo.Complaints ADD OfficerDecidedAt DATETIME2 NULL;
IF COL_LENGTH('dbo.Complaints', 'FirNumber') IS NULL
    ALTER TABLE dbo.Complaints ADD FirNumber NVARCHAR(60) NULL;
IF COL_LENGTH('dbo.Complaints', 'FirRegisteredAt') IS NULL
    ALTER TABLE dbo.Complaints ADD FirRegisteredAt DATETIME2 NULL;
IF COL_LENGTH('dbo.Complaints', 'VisitAt') IS NULL
    ALTER TABLE dbo.Complaints ADD VisitAt DATETIME2 NULL;
IF COL_LENGTH('dbo.Complaints', 'VisitInstructions') IS NULL
    ALTER TABLE dbo.Complaints ADD VisitInstructions NVARCHAR(1000) NULL;
IF COL_LENGTH('dbo.Complaints', 'UpdatedAt') IS NULL
    ALTER TABLE dbo.Complaints ADD UpdatedAt DATETIME2 NOT NULL
        CONSTRAINT DF_Complaints_UpdatedAt DEFAULT SYSUTCDATETIME();
GO

-- Complaints: widen status check to the live workflow statuses.
-- (Original check allowed only Pending/Complete; existing rows keep working
-- because Pending rows are first mapped to PENDING_MUKHBIR.)
DECLARE @constraint SYSNAME;
SELECT @constraint = cc.name
FROM sys.check_constraints cc
JOIN sys.columns c ON c.object_id = cc.parent_object_id
    AND c.column_id = cc.parent_column_id
WHERE cc.parent_object_id = OBJECT_ID('dbo.Complaints') AND c.name = 'Status';
IF @constraint IS NOT NULL
    EXEC('ALTER TABLE dbo.Complaints DROP CONSTRAINT ' + @constraint);
GO
UPDATE dbo.Complaints SET Status = N'PENDING_MUKHBIR' WHERE Status = N'Pending';
UPDATE dbo.Complaints SET Status = N'FIR_REGISTERED' WHERE Status = N'Complete';
GO
IF NOT EXISTS (SELECT 1 FROM sys.check_constraints
               WHERE parent_object_id = OBJECT_ID('dbo.Complaints')
                 AND name = 'CK_Complaints_Status_Stage2')
    ALTER TABLE dbo.Complaints ADD CONSTRAINT CK_Complaints_Status_Stage2
        CHECK (Status IN (N'PENDING_MUKHBIR', N'VERIFIED', N'REJECTED_BY_MUKHBIR',
                          N'FIR_REGISTERED', N'REJECTED_BY_OFFICER', N'VISIT_SCHEDULED'));
GO
-- Status column must fit the longest value
ALTER TABLE dbo.Complaints ALTER COLUMN Status NVARCHAR(30) NOT NULL;
GO

-- StaffAssignments: higher authority binds email -> role + precinct.
-- Password/OTP are Clerk's job; no password is stored here.
-- Role 'Staff' = single lab demo account (both roles, all areas, AreaId NULL).
IF OBJECT_ID('dbo.StaffAssignments', 'U') IS NULL
CREATE TABLE dbo.StaffAssignments (
    AssignmentId INT IDENTITY(1,1) PRIMARY KEY,
    Email NVARCHAR(255) NOT NULL UNIQUE,
    Role NVARCHAR(30) NOT NULL
        CHECK (Role IN (N'Mukhbir', N'PoliceOfficer', N'Staff')),
    AreaId INT NULL REFERENCES dbo.Areas(AreaId),
    FullName NVARCHAR(150) NOT NULL,
    BadgeNumber NVARCHAR(50) NULL,
    Rank NVARCHAR(80) NULL,
    IsActive BIT NOT NULL DEFAULT 1,
    CreatedAt DATETIME2 NOT NULL DEFAULT SYSUTCDATETIME(),
    UpdatedAt DATETIME2 NOT NULL DEFAULT SYSUTCDATETIME()
);
GO

-- Notifications: in-app alerts at every workflow step
-- (original MukhbirNotifications table is kept as-is).
IF OBJECT_ID('dbo.Notifications', 'U') IS NULL
CREATE TABLE dbo.Notifications (
    NotificationId INT IDENTITY(1,1) PRIMARY KEY,
    UserId INT NOT NULL REFERENCES dbo.Users(UserId),
    Type NVARCHAR(50) NOT NULL,
    Title NVARCHAR(200) NOT NULL,
    Message NVARCHAR(1000) NOT NULL,
    ComplaintId INT NULL REFERENCES dbo.Complaints(ComplaintId),
    IsRead BIT NOT NULL DEFAULT 0,
    CreatedAt DATETIME2 NOT NULL DEFAULT SYSUTCDATETIME()
);
GO

-- Seed areas + categories (same as live) when tables are empty
IF NOT EXISTS (SELECT 1 FROM dbo.Areas)
INSERT INTO dbo.Areas (AreaName, StationName, StationAddress) VALUES
    (N'Samanabad',   N'PS Samanabad',   N'Samanabad, Lahore'),
    (N'Gulberg',     N'PS Gulberg',     N'Gulberg, Lahore'),
    (N'Model Town',  N'PS Model Town',  N'Model Town, Lahore'),
    (N'Johar Town',  N'PS Johar Town',  N'Johar Town, Lahore'),
    (N'Garhi Shahu', N'PS Garhi Shahu', N'Garhi Shahu, Lahore'),
    (N'Iqbal Town',  N'PS Iqbal Town',  N'Iqbal Town, Lahore');
GO

IF NOT EXISTS (SELECT 1 FROM dbo.CrimeCategories)
INSERT INTO dbo.CrimeCategories (CategoryName, SeverityLevel) VALUES
    (N'Theft',           N'Medium'),
    (N'Robbery',         N'High'),
    (N'Assault',         N'High'),
    (N'Harassment',      N'Medium'),
    (N'Fraud',           N'Medium'),
    (N'Property Damage', N'Low'),
    (N'Missing Person',  N'High'),
    (N'Other',           N'Low');
GO

-- Lab demo staff assignment: one email holding both roles (all areas).
-- Replace with one row per employee (official email, single role, area)
-- for a real deployment.
IF NOT EXISTS (SELECT 1 FROM dbo.StaffAssignments WHERE Email = N'zaeemali272@gmail.com')
INSERT INTO dbo.StaffAssignments (Email, Role, AreaId, FullName, BadgeNumber, Rank)
VALUES (N'zaeemali272@gmail.com', N'Staff', NULL, N'Zaeem Ali', N'OFF-001', N'Inspector');
GO
