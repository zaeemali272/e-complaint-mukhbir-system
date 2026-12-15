import type { Area, UserProfile } from "@/types/user";

export const DEMO_AREAS: Area[] = [
  {
    areaId: 1,
    areaName: "Samanabad",
    stationName: "PS Samanabad",
    stationAddress: "Main Boulevard, Samanabad, Lahore",
  },
  {
    areaId: 2,
    areaName: "Gulberg",
    stationName: "PS Gulberg",
    stationAddress: "Main Market Road, Gulberg II, Lahore",
  },
  {
    areaId: 3,
    areaName: "Model Town",
    stationName: "PS Model Town",
    stationAddress: "C-Block Commercial Area, Model Town, Lahore",
  },
  {
    areaId: 4,
    areaName: "Johar Town",
    stationName: "PS Johar Town",
    stationAddress: "G-1 Market, Johar Town, Lahore",
  },
  {
    areaId: 5,
    areaName: "Garhi Shahu",
    stationName: "PS Garhi Shahu",
    stationAddress: "Allama Iqbal Road, Garhi Shahu, Lahore",
  },
  {
    areaId: 6,
    areaName: "Iqbal Town",
    stationName: "PS Iqbal Town",
    stationAddress: "Moon Market, Allama Iqbal Town, Lahore",
  },
];

const DEMO_PROFILE_STORAGE_KEY = "ecomplaint_demo_profile";

export function getDemoProfile(): UserProfile | null {
  if (typeof window === "undefined") return null;
  try {
    const raw = window.localStorage.getItem(DEMO_PROFILE_STORAGE_KEY);
    return raw ? (JSON.parse(raw) as UserProfile) : null;
  } catch {
    return null;
  }
}

export function saveDemoProfile(profile: UserProfile): void {
  if (typeof window === "undefined") return;
  try {
    window.localStorage.setItem(
      DEMO_PROFILE_STORAGE_KEY,
      JSON.stringify(profile)
    );
  } catch {
    // Ignore storage quota errors in demo mode
  }
}

export function clearDemoProfile(): void {
  if (typeof window === "undefined") return;
  try {
    window.localStorage.removeItem(DEMO_PROFILE_STORAGE_KEY);
  } catch {
    // Ignore storage errors
  }
}
