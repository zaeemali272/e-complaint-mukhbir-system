"use client";

import { useEffect, useState, type FormEvent } from "react";
import {
  createComplaint,
  getAreas,
  getCategories,
  mukhbirDecision,
  officerDecision,
} from "@/lib/api";
import type { Area, UserProfile } from "@/types/user";
import type { Complaint, CrimeCategory } from "@/types/complaint";
import { ComplaintCard } from "./complaint-card";

const inputClass =
  "mt-1 block min-h-[44px] w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900 focus:border-gov-green focus:outline-none focus:ring-2 focus:ring-gov-green/30";
const labelClass = "block text-sm font-medium text-slate-800";

function EmptyState({ text }: { text: string }) {
  return (
    <div className="rounded-xl border border-dashed border-slate-300 bg-white p-8 text-center text-sm text-slate-600">
      {text}
    </div>
  );
}

/* ---------------- Citizen ---------------- */

export function CitizenPanel({
  profile,
  complaints,
  onChanged,
}: {
  profile: UserProfile;
  complaints: Complaint[];
  onChanged: () => void;
}) {
  const [areas, setAreas] = useState<Area[]>([]);
  const [categories, setCategories] = useState<CrimeCategory[]>([]);
  const [categoryId, setCategoryId] = useState("");
  const [areaId, setAreaId] = useState(String(profile.areaId ?? ""));
  const [title, setTitle] = useState("");
  const [description, setDescription] = useState("");
  const [incidentLocation, setIncidentLocation] = useState("");
  const [incidentAt, setIncidentAt] = useState("");
  const [evidenceNote, setEvidenceNote] = useState("");
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [success, setSuccess] = useState<string | null>(null);

  useEffect(() => {
    void (async () => {
      const [areaResult, categoryResult] = await Promise.all([
        getAreas(),
        getCategories(),
      ]);
      if (areaResult.data) setAreas(areaResult.data);
      if (categoryResult.data) setCategories(categoryResult.data);
    })();
  }, []);

  async function handleSubmit(event: FormEvent) {
    event.preventDefault();
    setError(null);
    setSuccess(null);
    if (!categoryId || !areaId) {
      setError("Select a category and area.");
      return;
    }
    if (!incidentAt) {
      setError("Select the incident date and time.");
      return;
    }
    setSubmitting(true);
    const result = await createComplaint({
      categoryId: Number(categoryId),
      areaId: Number(areaId),
      title,
      description,
      incidentLocation,
      incidentAt: new Date(incidentAt).toISOString(),
      evidenceNote: evidenceNote.trim() || undefined,
    });
    setSubmitting(false);
    if (result.error || !result.data) {
      setError(result.error ?? "Could not register the complaint.");
      return;
    }
    setSuccess(
      `Complaint #${result.data.complaintId} registered. It has been sent to the ${result.data.areaName} Mukhbir for witness verification.`
    );
    setTitle("");
    setDescription("");
    setIncidentLocation("");
    setIncidentAt("");
    setEvidenceNote("");
    setCategoryId("");
    onChanged();
  }

  return (
    <div className="space-y-8">
      <section aria-labelledby="file-complaint" className="rounded-xl border border-slate-200 bg-white p-5 shadow-xs sm:p-6">
        <h2 id="file-complaint" className="text-lg font-bold text-slate-900">
          Register a Complaint
        </h2>
        <p className="mt-1 text-sm text-slate-600">
          Your complaint goes first to the Mukhbir of the selected area, who
          verifies it as a witness. If approved, it proceeds to the police
          station for FIR registration.
        </p>
        <form onSubmit={handleSubmit} className="mt-5 grid gap-4 sm:grid-cols-2">
          <div>
            <label htmlFor="category" className={labelClass}>Crime category</label>
            <select id="category" required value={categoryId} onChange={(e) => setCategoryId(e.target.value)} className={inputClass}>
              <option value="">Select category</option>
              {categories.map((c) => (
                <option key={c.categoryId} value={c.categoryId}>{c.name}</option>
              ))}
            </select>
          </div>
          <div>
            <label htmlFor="area" className={labelClass}>Area where it happened</label>
            <select id="area" required value={areaId} onChange={(e) => setAreaId(e.target.value)} className={inputClass}>
              <option value="">Select area</option>
              {areas.map((a) => (
                <option key={a.areaId} value={a.areaId}>
                  {a.areaName} ({a.stationName})
                </option>
              ))}
            </select>
          </div>
          <div className="sm:col-span-2">
            <label htmlFor="title" className={labelClass}>Title</label>
            <input id="title" required minLength={5} maxLength={160} value={title} onChange={(e) => setTitle(e.target.value)} placeholder="e.g. Mobile phone snatched near Main Market" className={inputClass} />
          </div>
          <div className="sm:col-span-2">
            <label htmlFor="description" className={labelClass}>What happened?</label>
            <textarea id="description" required minLength={20} maxLength={4000} rows={4} value={description} onChange={(e) => setDescription(e.target.value)} placeholder="Describe the incident in detail: who, what, and how it happened." className={inputClass} />
          </div>
          <div>
            <label htmlFor="location" className={labelClass}>Incident location</label>
            <input id="location" required maxLength={300} value={incidentLocation} onChange={(e) => setIncidentLocation(e.target.value)} placeholder="Street / landmark" className={inputClass} />
          </div>
          <div>
            <label htmlFor="incidentAt" className={labelClass}>Incident date &amp; time</label>
            <input id="incidentAt" type="datetime-local" required value={incidentAt} onChange={(e) => setIncidentAt(e.target.value)} className={inputClass} />
          </div>
          <div className="sm:col-span-2">
            <label htmlFor="evidence" className={labelClass}>
              Evidence note or link <span className="font-normal text-slate-500">(optional)</span>
            </label>
            <input id="evidence" maxLength={500} value={evidenceNote} onChange={(e) => setEvidenceNote(e.target.value)} placeholder="e.g. CCTV footage available at the shop, or paste a photo/video link" className={inputClass} />
          </div>
          {error && (
            <p role="alert" className="rounded-lg border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-800 sm:col-span-2">{error}</p>
          )}
          {success && (
            <p role="status" className="rounded-lg border border-teal-200 bg-teal-50 px-4 py-3 text-sm text-gov-green-dark sm:col-span-2">{success}</p>
          )}
          <div className="sm:col-span-2">
            <button type="submit" disabled={submitting} className="inline-flex min-h-[44px] items-center justify-center rounded-lg bg-gov-green px-6 py-2.5 text-sm font-semibold text-white hover:bg-gov-green-dark disabled:opacity-60 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-gov-green">
              {submitting ? "Registering..." : "Register Complaint"}
            </button>
          </div>
        </form>
      </section>

      <section aria-labelledby="my-complaints">
        <h2 id="my-complaints" className="text-lg font-bold text-slate-900">
          My Complaints
        </h2>
        <div className="mt-4 space-y-4">
          {complaints.length === 0 ? (
            <EmptyState text="You have not registered any complaints yet." />
          ) : (
            complaints.map((c) => <ComplaintCard key={c.complaintId} complaint={c} />)
          )}
        </div>
      </section>
    </div>
  );
}

/* ---------------- Mukhbir ---------------- */

function MukhbirDecisionForm({
  complaint,
  onChanged,
}: {
  complaint: Complaint;
  onChanged: () => void;
}) {
  const [remarks, setRemarks] = useState("");
  const [busy, setBusy] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  async function decide(decision: "approve" | "reject") {
    if (remarks.trim().length < 3) {
      setError("Write your witness remarks first.");
      return;
    }
    setBusy(decision);
    setError(null);
    const result = await mukhbirDecision(complaint.complaintId, decision, remarks);
    setBusy(null);
    if (result.error) {
      setError(result.error);
      return;
    }
    onChanged();
  }

  return (
    <div className="mt-4 border-t border-slate-100 pt-4">
      <label htmlFor={`mukhbir-remarks-${complaint.complaintId}`} className={labelClass}>
        Witness remarks
      </label>
      <textarea
        id={`mukhbir-remarks-${complaint.complaintId}`}
        rows={2}
        maxLength={1000}
        value={remarks}
        onChange={(e) => setRemarks(e.target.value)}
        placeholder="Did this incident actually happen in your area? What did you confirm?"
        className={inputClass}
      />
      {error && <p role="alert" className="mt-2 text-sm text-red-700">{error}</p>}
      <div className="mt-3 flex flex-wrap gap-2">
        <button type="button" disabled={busy !== null} onClick={() => void decide("approve")} className="inline-flex min-h-[44px] items-center rounded-lg bg-gov-green px-5 py-2.5 text-sm font-semibold text-white hover:bg-gov-green-dark disabled:opacity-60">
          {busy === "approve" ? "Approving..." : "Approve — Send to Police"}
        </button>
        <button type="button" disabled={busy !== null} onClick={() => void decide("reject")} className="inline-flex min-h-[44px] items-center rounded-lg border border-red-300 bg-white px-5 py-2.5 text-sm font-semibold text-red-700 hover:bg-red-50 disabled:opacity-60">
          {busy === "reject" ? "Rejecting..." : "Reject Complaint"}
        </button>
      </div>
    </div>
  );
}

export function MukhbirPanel({
  profile,
  complaints,
  onChanged,
}: {
  profile: UserProfile;
  complaints: Complaint[];
  onChanged: () => void;
}) {
  const pending = complaints.filter((c) => c.status === "PENDING_MUKHBIR");
  const history = complaints.filter((c) => c.status !== "PENDING_MUKHBIR");
  return (
    <div className="space-y-8">
      <section aria-labelledby="mukhbir-queue">
        <h2 id="mukhbir-queue" className="text-lg font-bold text-slate-900">
          Verification Queue — {profile.staffAllAreas ? "All Areas" : profile.areaName}
        </h2>
        <p className="mt-1 text-sm text-slate-600">
          As the Mukhbir (witness), confirm whether each incident actually
          happened. Approved complaints proceed to the police station for
          FIR registration.
        </p>
        <div className="mt-4 space-y-4">
          {pending.length === 0 ? (
            <EmptyState text="No complaints are waiting for your verification." />
          ) : (
            pending.map((c) => (
              <ComplaintCard key={c.complaintId} complaint={c} showComplainant>
                <MukhbirDecisionForm complaint={c} onChanged={onChanged} />
              </ComplaintCard>
            ))
          )}
        </div>
      </section>
      <section aria-labelledby="mukhbir-history">
        <h2 id="mukhbir-history" className="text-lg font-bold text-slate-900">
          Decision History
        </h2>
        <div className="mt-4 space-y-4">
          {history.length === 0 ? (
            <EmptyState text="No decisions yet." />
          ) : (
            history.map((c) => (
              <ComplaintCard key={c.complaintId} complaint={c} showComplainant />
            ))
          )}
        </div>
      </section>
    </div>
  );
}

/* ---------------- Police Officer ---------------- */

function OfficerActions({
  complaint,
  onChanged,
}: {
  complaint: Complaint;
  onChanged: () => void;
}) {
  const [remarks, setRemarks] = useState("");
  const [visitAt, setVisitAt] = useState("");
  const [visitInstructions, setVisitInstructions] = useState("");
  const [busy, setBusy] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  async function act(
    action: "register_fir" | "reject" | "schedule_visit"
  ) {
    setError(null);
    if (action !== "schedule_visit" && remarks.trim().length < 3) {
      setError("Write your remarks first.");
      return;
    }
    if (action === "schedule_visit" && (!visitAt || visitInstructions.trim().length < 3)) {
      setError("Select a visit date/time and write instructions.");
      return;
    }
    setBusy(action);
    const result = await officerDecision(complaint.complaintId, {
      action,
      remarks: remarks.trim() || undefined,
      visitAt: visitAt ? new Date(visitAt).toISOString() : undefined,
      visitInstructions: visitInstructions.trim() || undefined,
    });
    setBusy(null);
    if (result.error) {
      setError(result.error);
      return;
    }
    onChanged();
  }

  if (complaint.status === "VERIFIED") {
    return (
      <div className="mt-4 border-t border-slate-100 pt-4">
        <label htmlFor={`officer-remarks-${complaint.complaintId}`} className={labelClass}>
          Officer remarks
        </label>
        <textarea
          id={`officer-remarks-${complaint.complaintId}`}
          rows={2}
          maxLength={1000}
          value={remarks}
          onChange={(e) => setRemarks(e.target.value)}
          placeholder="Remarks for FIR registration or rejection"
          className={inputClass}
        />
        {error && <p role="alert" className="mt-2 text-sm text-red-700">{error}</p>}
        <div className="mt-3 flex flex-wrap gap-2">
          <button type="button" disabled={busy !== null} onClick={() => void act("register_fir")} className="inline-flex min-h-[44px] items-center rounded-lg bg-gov-navy px-5 py-2.5 text-sm font-semibold text-white hover:bg-gov-navy-dark disabled:opacity-60">
            {busy === "register_fir" ? "Registering..." : "Register FIR"}
          </button>
          <button type="button" disabled={busy !== null} onClick={() => void act("reject")} className="inline-flex min-h-[44px] items-center rounded-lg border border-red-300 bg-white px-5 py-2.5 text-sm font-semibold text-red-700 hover:bg-red-50 disabled:opacity-60">
            {busy === "reject" ? "Rejecting..." : "Reject Complaint"}
          </button>
        </div>
      </div>
    );
  }

  if (complaint.status === "FIR_REGISTERED" || complaint.status === "VISIT_SCHEDULED") {
    return (
      <div className="mt-4 border-t border-slate-100 pt-4">
        <p className="text-sm font-medium text-slate-800">
          {complaint.status === "VISIT_SCHEDULED"
            ? "Reschedule station visit"
            : "Schedule station visit"}
        </p>
        <div className="mt-3 grid gap-4 sm:grid-cols-2">
          <div>
            <label htmlFor={`visit-at-${complaint.complaintId}`} className={labelClass}>
              Visit date &amp; time
            </label>
            <input id={`visit-at-${complaint.complaintId}`} type="datetime-local" value={visitAt} onChange={(e) => setVisitAt(e.target.value)} className={inputClass} />
          </div>
          <div>
            <label htmlFor={`visit-inst-${complaint.complaintId}`} className={labelClass}>
              Instructions for citizen
            </label>
            <input id={`visit-inst-${complaint.complaintId}`} maxLength={1000} value={visitInstructions} onChange={(e) => setVisitInstructions(e.target.value)} placeholder="e.g. Bring CNIC and evidence photos" className={inputClass} />
          </div>
        </div>
        {error && <p role="alert" className="mt-2 text-sm text-red-700">{error}</p>}
        <button type="button" disabled={busy !== null} onClick={() => void act("schedule_visit")} className="mt-3 inline-flex min-h-[44px] items-center rounded-lg bg-gov-green px-5 py-2.5 text-sm font-semibold text-white hover:bg-gov-green-dark disabled:opacity-60">
          {busy === "schedule_visit" ? "Scheduling..." : "Schedule Visit"}
        </button>
      </div>
    );
  }

  return null;
}

export function OfficerPanel({
  profile,
  complaints,
  onChanged,
}: {
  profile: UserProfile;
  complaints: Complaint[];
  onChanged: () => void;
}) {
  const awaiting = complaints.filter((c) => c.status === "VERIFIED");
  const rest = complaints.filter((c) => c.status !== "VERIFIED");
  return (
    <div className="space-y-8">
      <section aria-labelledby="officer-queue">
        <h2 id="officer-queue" className="text-lg font-bold text-slate-900">
          FIR Queue — {profile.staffAllAreas ? "All Areas" : profile.stationName}
        </h2>
        <p className="mt-1 text-sm text-slate-600">
          Mukhbir-verified complaints
          {profile.staffAllAreas ? " from all areas" : ` from ${profile.areaName}`}{" "}
          waiting for FIR registration.
        </p>
        <div className="mt-4 space-y-4">
          {awaiting.length === 0 ? (
            <EmptyState text="No verified complaints are waiting for FIR registration." />
          ) : (
            awaiting.map((c) => (
              <ComplaintCard key={c.complaintId} complaint={c} showComplainant>
                <OfficerActions complaint={c} onChanged={onChanged} />
              </ComplaintCard>
            ))
          )}
        </div>
      </section>
      <section aria-labelledby="officer-history">
        <h2 id="officer-history" className="text-lg font-bold text-slate-900">
          FIR &amp; Decision History
        </h2>
        <div className="mt-4 space-y-4">
          {rest.length === 0 ? (
            <EmptyState text="No FIRs or decisions yet." />
          ) : (
            rest.map((c) => (
              <ComplaintCard key={c.complaintId} complaint={c} showComplainant>
                <OfficerActions complaint={c} onChanged={onChanged} />
              </ComplaintCard>
            ))
          )}
        </div>
      </section>
    </div>
  );
}
