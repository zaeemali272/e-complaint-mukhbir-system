"use client";

import { useState, type ReactNode } from "react";
import {
  COMPLAINT_STATUS_LABELS,
  type Complaint,
  type ComplaintStatus,
} from "@/types/complaint";

const STATUS_STYLES: Record<ComplaintStatus, string> = {
  PENDING_MUKHBIR: "border-amber-200 bg-amber-50 text-amber-900",
  VERIFIED: "border-blue-200 bg-blue-50 text-blue-900",
  REJECTED_BY_MUKHBIR: "border-red-200 bg-red-50 text-red-800",
  FIR_REGISTERED: "border-teal-200 bg-teal-50 text-gov-green",
  REJECTED_BY_OFFICER: "border-red-200 bg-red-50 text-red-800",
  VISIT_SCHEDULED: "border-teal-300 bg-teal-100 text-gov-green-dark",
};

export function formatDateTime(value?: string | null): string {
  if (!value) return "—";
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return value;
  return date.toLocaleString("en-PK", {
    timeZone: "Asia/Karachi",
    day: "numeric",
    month: "short",
    year: "numeric",
    hour: "numeric",
    minute: "2-digit",
  });
}

function TimelineStep({
  title,
  detail,
  state,
}: {
  title: string;
  detail?: string;
  state: "done" | "current" | "pending" | "rejected";
}) {
  const dot =
    state === "done"
      ? "bg-gov-green"
      : state === "current"
        ? "bg-amber-500"
        : state === "rejected"
          ? "bg-red-600"
          : "bg-slate-300";
  return (
    <li className="flex gap-3">
      <span className={`mt-1.5 h-2.5 w-2.5 shrink-0 rounded-full ${dot}`} aria-hidden="true" />
      <div>
        <p className="text-sm font-medium text-slate-900">{title}</p>
        {detail && <p className="text-xs leading-relaxed text-slate-600">{detail}</p>}
      </div>
    </li>
  );
}

export function ComplaintTimeline({ complaint }: { complaint: Complaint }) {
  const s = complaint.status;
  const mukhbirState =
    s === "PENDING_MUKHBIR"
      ? "current"
      : s === "REJECTED_BY_MUKHBIR"
        ? "rejected"
        : "done";
  const officerState =
    s === "VERIFIED"
      ? "current"
      : s === "REJECTED_BY_OFFICER"
        ? "rejected"
        : s === "FIR_REGISTERED" || s === "VISIT_SCHEDULED"
          ? "done"
          : "pending";
  return (
    <ol className="space-y-3">
      <TimelineStep
        title="Complaint registered"
        detail={`${formatDateTime(complaint.createdAt)} · ${complaint.areaName} (${complaint.stationName})`}
        state="done"
      />
      <TimelineStep
        title={
          s === "REJECTED_BY_MUKHBIR"
            ? "Rejected by Mukhbir (witness verification)"
            : "Mukhbir witness verification"
        }
        detail={
          complaint.mukhbirRemarks
            ? `${complaint.mukhbirRemarks} (${formatDateTime(complaint.mukhbirDecidedAt)})`
            : s === "PENDING_MUKHBIR"
              ? "Waiting for the area Mukhbir to confirm the incident."
              : undefined
        }
        state={mukhbirState}
      />
      <TimelineStep
        title={
          s === "REJECTED_BY_OFFICER"
            ? "Rejected by Police Officer"
            : complaint.firNumber
              ? `FIR registered: ${complaint.firNumber}`
              : "Police Officer FIR decision"
        }
        detail={
          complaint.officerRemarks
            ? `${complaint.officerRemarks} (${formatDateTime(complaint.officerDecidedAt)})`
            : s === "VERIFIED"
              ? `Waiting for ${complaint.stationName} to register the FIR.`
              : undefined
        }
        state={officerState}
      />
      {(complaint.visitAt || s === "FIR_REGISTERED") && (
        <TimelineStep
          title={
            complaint.visitAt
              ? `Station visit: ${formatDateTime(complaint.visitAt)}`
              : "Station visit scheduling"
          }
          detail={
            complaint.visitInstructions ??
            (s === "FIR_REGISTERED"
              ? "The officer will schedule your station visit."
              : undefined)
          }
          state={complaint.visitAt ? "done" : "current"}
        />
      )}
    </ol>
  );
}

export function ComplaintCard({
  complaint,
  showComplainant = false,
  children,
}: {
  complaint: Complaint;
  showComplainant?: boolean;
  children?: ReactNode;
}) {
  const [expanded, setExpanded] = useState(false);
  return (
    <article className="rounded-xl border border-slate-200 bg-white p-4 shadow-xs sm:p-5">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div className="min-w-0">
          <h3 className="text-base font-semibold text-slate-900">
            {complaint.title}
          </h3>
          <p className="mt-0.5 text-xs text-slate-500">
            #{complaint.complaintId} · {complaint.categoryName} ·{" "}
            {complaint.areaName} · {formatDateTime(complaint.createdAt)}
            {showComplainant && complaint.complainantName
              ? ` · by ${complaint.complainantName}`
              : ""}
          </p>
        </div>
        <span
          className={`inline-flex shrink-0 items-center rounded-md border px-2.5 py-1 text-xs font-semibold ${STATUS_STYLES[complaint.status]}`}
        >
          {COMPLAINT_STATUS_LABELS[complaint.status]}
        </span>
      </div>

      {complaint.firNumber && (
        <p className="mt-2 text-sm font-medium text-gov-green">
          FIR Number: {complaint.firNumber}
        </p>
      )}

      <button
        type="button"
        onClick={() => setExpanded((v) => !v)}
        aria-expanded={expanded}
        className="mt-3 inline-flex min-h-[36px] items-center rounded-lg border border-slate-300 bg-white px-3 py-1.5 text-xs font-medium text-slate-700 hover:bg-slate-100 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-gov-green"
      >
        {expanded ? "Hide details" : "View details & timeline"}
      </button>

      {expanded && (
        <div className="mt-4 space-y-4 border-t border-slate-100 pt-4">
          <dl className="grid gap-3 text-sm sm:grid-cols-2">
            <div>
              <dt className="text-xs font-semibold uppercase tracking-wide text-slate-500">
                Incident location
              </dt>
              <dd className="mt-0.5 text-slate-800">{complaint.incidentLocation}</dd>
            </div>
            <div>
              <dt className="text-xs font-semibold uppercase tracking-wide text-slate-500">
                Incident date/time
              </dt>
              <dd className="mt-0.5 text-slate-800">
                {formatDateTime(complaint.incidentAt)}
              </dd>
            </div>
            <div className="sm:col-span-2">
              <dt className="text-xs font-semibold uppercase tracking-wide text-slate-500">
                Description
              </dt>
              <dd className="mt-0.5 whitespace-pre-wrap text-slate-800">
                {complaint.description}
              </dd>
            </div>
            {complaint.evidenceNote && (
              <div className="sm:col-span-2">
                <dt className="text-xs font-semibold uppercase tracking-wide text-slate-500">
                  Evidence note / link
                </dt>
                <dd className="mt-0.5 break-words text-slate-800">
                  {complaint.evidenceNote}
                </dd>
              </div>
            )}
          </dl>
          <ComplaintTimeline complaint={complaint} />
        </div>
      )}

      {children}
    </article>
  );
}
