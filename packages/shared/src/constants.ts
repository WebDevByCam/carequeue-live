// ── Shared constants ─────────────────────────────────────────────────

export const DEPARTMENTS = [
  "general",
  "cardiology",
  "orthopedics",
  "pediatrics",
  "emergency",
] as const;

export type Department = (typeof DEPARTMENTS)[number];

export const PRIORITIES = ["low", "normal", "urgent"] as const;
export type Priority = (typeof PRIORITIES)[number];

export const SESSION_STATUSES = [
  "queued",
  "reviewing",
  "booked",
  "escalated",
  "completed",
  "cancelled",
] as const;
export type SessionStatus = (typeof SESSION_STATUSES)[number];

export const TRIAGE_LEVELS = ["critical", "urgent", "standard", "low"] as const;
export type TriageLevel = (typeof TRIAGE_LEVELS)[number];

/** Average minutes per patient ahead in queue — used for wait estimates */
export const AVG_MINUTES_PER_PATIENT = 5;
