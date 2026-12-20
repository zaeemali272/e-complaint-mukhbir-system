export type UserRole = "Complainant" | "Mukhbir" | "PoliceOfficer";

export type PoliceRank =
  | "ASI"
  | "Sub-Inspector"
  | "Inspector"
  | "SHO"
  | "DSP";

export interface Area {
  areaId: number;
  areaName: string;
  stationName: string;
  stationAddress?: string;
}

export interface UserProfile {
  userId: number;
  clerkUserId: string;
  fullName: string;
  cnic: string;
  phone: string;
  email: string;
  areaId: number;
  areaName: string;
  stationName?: string | null;
  role: UserRole;
  badgeNumber?: string | null;
  rank?: string | null;
  createdAt?: string;
  dashboardSections?: string[];
  /** Authority-assigned staff access layered on this profile. */
  isStaff?: boolean;
  staffRoles?: ("Mukhbir" | "PoliceOfficer")[];
  /** Dual lab staff account: queues cover every area. */
  staffAllAreas?: boolean;
  authKind?: "staff" | "clerk";
  username?: string;
}

export interface OnboardingPayload {
  clerkUserId: string;
  fullName: string;
  cnic: string;
  phone: string;
  email: string;
  areaId: number;
  role?: UserRole;
  badgeNumber?: string;
  rank?: string;
  stationName?: string;
}

export interface ApiResult<T> {
  data: T | null;
  error: string | null;
  status: number;
  isDemo?: boolean;
}
