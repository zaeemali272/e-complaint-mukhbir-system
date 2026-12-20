export type ComplaintStatus =
  | "PENDING_MUKHBIR"
  | "VERIFIED"
  | "REJECTED_BY_MUKHBIR"
  | "FIR_REGISTERED"
  | "REJECTED_BY_OFFICER"
  | "VISIT_SCHEDULED";

export const COMPLAINT_STATUS_LABELS: Record<ComplaintStatus, string> = {
  PENDING_MUKHBIR: "Pending Mukhbir Verification",
  VERIFIED: "Verified — With Police Officer",
  REJECTED_BY_MUKHBIR: "Rejected by Mukhbir",
  FIR_REGISTERED: "FIR Registered",
  REJECTED_BY_OFFICER: "Rejected by Police Officer",
  VISIT_SCHEDULED: "Station Visit Scheduled",
};

export interface CrimeCategory {
  categoryId: number;
  name: string;
  description?: string | null;
}

export interface Complaint {
  complaintId: number;
  complainantUserId: number;
  complainantName?: string | null;
  areaId: number;
  areaName: string;
  stationName: string;
  categoryId: number;
  categoryName: string;
  title: string;
  description: string;
  incidentLocation: string;
  incidentAt: string;
  evidenceNote?: string | null;
  status: ComplaintStatus;
  mukhbirRemarks?: string | null;
  mukhbirDecidedAt?: string | null;
  officerRemarks?: string | null;
  officerDecidedAt?: string | null;
  firNumber?: string | null;
  firRegisteredAt?: string | null;
  visitAt?: string | null;
  visitInstructions?: string | null;
  createdAt: string;
  updatedAt: string;
}

export interface CreateComplaintPayload {
  categoryId: number;
  areaId: number;
  title: string;
  description: string;
  incidentLocation: string;
  incidentAt: string;
  evidenceNote?: string;
}

export interface AppNotification {
  notificationId: number;
  type: string;
  title: string;
  message: string;
  complaintId?: number | null;
  isRead: boolean;
  createdAt: string;
}
