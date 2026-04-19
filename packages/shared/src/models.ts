// ── DynamoDB record shapes ───────────────────────────────────────────

import type { Department, Priority, SessionStatus } from "./constants";

export interface ConnectionRecord {
  connectionId: string;
  role?: "patient" | "staff";
  department?: Department;
  connectedAt: string;
  ttl: number;
}

export interface QueueSessionRecord {
  sessionId: string;
  connectionId: string;
  department: Department;
  patientName: string;
  priority: Priority;
  chiefComplaint: string;
  age: number;
  triageScore: number; // 0-100, higher = more urgent
  triageSort: string;  // GSI sort key: pad3(100-score) + "#" + ISO timestamp
  status: SessionStatus;
  createdAt: string;
  updatedAt: string;
  ttl: number;
}
