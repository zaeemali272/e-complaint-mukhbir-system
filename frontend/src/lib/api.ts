import type {
  ApiResult,
  Area,
  OnboardingPayload,
  UserProfile,
} from "@/types/user";
import { DEMO_AREAS, getDemoProfile, saveDemoProfile } from "@/lib/mock-data";
import type {
  AppNotification,
  Complaint,
  CreateComplaintPayload,
  CrimeCategory,
} from "@/types/complaint";

// API location:
// - NEXT_PUBLIC_API_BASE_URL set: use that backend (e.g. the ASP.NET Core
//   API at http://localhost:5068 during local lab work).
// - Unset: use this app's own Next.js API routes (/api/...) backed by
//   Neon Postgres — that is how the free Vercel deployment runs live.
const API_BASE_URL =
  process.env.NEXT_PUBLIC_API_BASE_URL?.replace(/\/$/, "") ?? "";

const DEMO_MODE_ENABLED =
  process.env.NEXT_PUBLIC_ENABLE_DEMO_MODE !== "false";

function buildHeaders(
  token?: string | null,
  clerkUserId?: string | null
): HeadersInit {
  const headers: Record<string, string> = {
    "Content-Type": "application/json",
  };
  if (token) {
    headers["Authorization"] = `Bearer ${token}`;
  }
  if (clerkUserId) {
    headers["X-Clerk-User-Id"] = clerkUserId;
  }
  return headers;
}

async function extractErrorMessage(response: Response): Promise<string> {
  try {
    const body = await response.json();
    if (typeof body?.message === "string" && body.message.trim()) {
      return body.message;
    }
    if (typeof body?.title === "string" && body.title.trim()) {
      return body.title;
    }
    if (typeof body?.error === "string" && body.error.trim()) {
      return body.error;
    }
  } catch {
    // Response body is not JSON
  }
  return `Request failed with status ${response.status}`;
}

/**
 * Fetches covered residential areas & police stations from GET /api/areas.
 */
export async function getAreas(
  token?: string | null
): Promise<ApiResult<Area[]>> {
  try {
    const response = await fetch(`${API_BASE_URL}/api/areas`, {
      method: "GET",
      headers: buildHeaders(token),
      cache: "no-store",
    });

    if (response.status === 503 && DEMO_MODE_ENABLED) {
      return { data: DEMO_AREAS, error: null, status: 200, isDemo: true };
    }
    if (!response.ok) {
      const errorMsg = await extractErrorMessage(response);
      return { data: null, error: errorMsg, status: response.status };
    }

    const data = (await response.json()) as Area[];
    return { data, error: null, status: response.status };
  } catch {
    if (DEMO_MODE_ENABLED) {
      return { data: DEMO_AREAS, error: null, status: 200, isDemo: true };
    }
    return {
      data: null,
      error:
        "Unable to reach the backend server to load areas. Ensure the ASP.NET Core API is running.",
      status: 0,
    };
  }
}

/**
 * Checks whether the signed-in Clerk user already has a profile in dbo.Users
 * via GET /api/users/me.
 */
export async function getCurrentUser(
  token?: string | null,
  clerkUserId?: string | null
): Promise<ApiResult<UserProfile>> {
  try {
    const query = clerkUserId
      ? `?clerkUserId=${encodeURIComponent(clerkUserId)}`
      : "";
    const response = await fetch(`${API_BASE_URL}/api/users/me${query}`, {
      method: "GET",
      headers: buildHeaders(token, clerkUserId),
      cache: "no-store",
    });

    if (response.status === 503 && DEMO_MODE_ENABLED) {
      const demoProfile = getDemoProfile();
      if (demoProfile) {
        return { data: demoProfile, error: null, status: 200, isDemo: true };
      }
      return { data: null, error: null, status: 404, isDemo: true };
    }
    if (response.status === 404) {
      return { data: null, error: null, status: 404 };
    }

    if (!response.ok) {
      const errorMsg = await extractErrorMessage(response);
      return { data: null, error: errorMsg, status: response.status };
    }

    const data = (await response.json()) as UserProfile | null;
    if (!data || !data.userId) {
      return { data: null, error: null, status: 404 };
    }

    return { data, error: null, status: response.status };
  } catch {
    if (DEMO_MODE_ENABLED) {
      const demoProfile = getDemoProfile();
      if (demoProfile) {
        return { data: demoProfile, error: null, status: 200, isDemo: true };
      }
      return { data: null, error: null, status: 404, isDemo: true };
    }
    return {
      data: null,
      error:
        "Unable to connect to the backend API (GET /api/users/me). Please verify the server is running.",
      status: 0,
    };
  }
}

/**
 * Submits new user onboarding details to POST /api/users/onboarding.
 */
export async function submitOnboarding(
  payload: OnboardingPayload,
  token?: string | null
): Promise<ApiResult<UserProfile>> {
  try {
    const response = await fetch(`${API_BASE_URL}/api/users/onboarding`, {
      method: "POST",
      headers: buildHeaders(token),
      body: JSON.stringify(payload),
    });

    if (response.status === 503 && DEMO_MODE_ENABLED) {
      throw new Error("Backend not configured; using demo mode");
    }
    if (!response.ok) {
      const errorMsg = await extractErrorMessage(response);
      return { data: null, error: errorMsg, status: response.status };
    }

    const data = (await response.json()) as UserProfile;
    return { data, error: null, status: response.status };
  } catch {
    if (DEMO_MODE_ENABLED) {
      const matchedArea = DEMO_AREAS.find((a) => a.areaId === payload.areaId);
      const demoProfile: UserProfile = {
        userId: Math.floor(1000 + Math.random() * 9000),
        clerkUserId: payload.clerkUserId,
        fullName: payload.fullName,
        cnic: payload.cnic,
        phone: payload.phone,
        email: payload.email,
        areaId: payload.areaId,
        areaName: matchedArea?.areaName ?? "Assigned Area",
        stationName: matchedArea?.stationName ?? null,
        role: "Complainant",
        badgeNumber: null,
        rank: null,
        createdAt: new Date().toISOString(),
      };
      saveDemoProfile(demoProfile);
      return { data: demoProfile, error: null, status: 201, isDemo: true };
    }

    return {
      data: null,
      error:
        "Unable to submit onboarding to the backend API (POST /api/users/onboarding).",
      status: 0,
    };
  }
}

/** Generic same-origin API call with the app's ApiResult shape. */
async function apiCall<T>(
  path: string,
  init?: RequestInit
): Promise<ApiResult<T>> {
  try {
    const response = await fetch(`${API_BASE_URL}${path}`, {
      ...init,
      headers: { "Content-Type": "application/json", ...(init?.headers ?? {}) },
      cache: "no-store",
    });
    if (!response.ok) {
      return {
        data: null,
        error: await extractErrorMessage(response),
        status: response.status,
      };
    }
    return {
      data: (await response.json()) as T,
      error: null,
      status: response.status,
    };
  } catch {
    return { data: null, error: "Unable to reach the server.", status: 0 };
  }
}

/** Unified profile: staff cookie session or Clerk citizen session. */
export function getMyProfile(): Promise<ApiResult<UserProfile>> {
  return apiCall<UserProfile>("/api/users/me");
}

export function staffLogin(
  username: string,
  password: string
): Promise<ApiResult<UserProfile>> {
  return apiCall<UserProfile>("/api/staff/login", {
    method: "POST",
    body: JSON.stringify({ username, password }),
  });
}

export function staffLogout(): Promise<ApiResult<{ ok: boolean }>> {
  return apiCall<{ ok: boolean }>("/api/staff/logout", { method: "POST" });
}

export function getCategories(): Promise<ApiResult<CrimeCategory[]>> {
  return apiCall<CrimeCategory[]>("/api/categories");
}

export function getComplaints(): Promise<ApiResult<Complaint[]>> {
  return apiCall<Complaint[]>("/api/complaints");
}

export function createComplaint(
  payload: CreateComplaintPayload
): Promise<ApiResult<Complaint>> {
  return apiCall<Complaint>("/api/complaints", {
    method: "POST",
    body: JSON.stringify(payload),
  });
}

export function mukhbirDecision(
  complaintId: number,
  decision: "approve" | "reject",
  remarks: string
): Promise<ApiResult<Complaint>> {
  return apiCall<Complaint>(`/api/complaints/${complaintId}/mukhbir-decision`, {
    method: "POST",
    body: JSON.stringify({ decision, remarks }),
  });
}

export function officerDecision(
  complaintId: number,
  body: {
    action: "register_fir" | "reject" | "schedule_visit";
    remarks?: string;
    visitAt?: string;
    visitInstructions?: string;
  }
): Promise<ApiResult<Complaint>> {
  return apiCall<Complaint>(`/api/complaints/${complaintId}/officer-decision`, {
    method: "POST",
    body: JSON.stringify(body),
  });
}

export function getNotifications(): Promise<ApiResult<AppNotification[]>> {
  return apiCall<AppNotification[]>("/api/notifications");
}

export function markNotificationsRead(): Promise<ApiResult<{ ok: boolean }>> {
  return apiCall<{ ok: boolean }>("/api/notifications/read", {
    method: "POST",
  });
}
