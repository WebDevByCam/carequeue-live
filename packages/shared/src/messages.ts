// ── WebSocket message contracts ──────────────────────────────────────
// Each "action" field maps to an API Gateway WebSocket route.
// Server messages use "type" to discriminate.

import type { Department, Priority, SessionStatus, TriageLevel } from "./constants";

// ── Client → Server (route = action) ────────────────────────────────

export interface RegisterClientPayload {
  role: "patient" | "staff";
  department?: Department;
  /** Optional: reconnecting patient rebinds to an existing session */
  sessionId?: string;
}

export interface SubmitIntakePayload {
  patientName: string;
  department: Department;
  priority: Priority;
  chiefComplaint: string;
  age: number;
}

export interface UpdateStatusPayload {
  sessionId: string;
  status: SessionStatus;
}

export interface RequestQueueSnapshotPayload {
  department: Department;
}

export type ClientMessage =
  | { action: "registerClient"; payload: RegisterClientPayload }
  | { action: "submitIntake"; payload: SubmitIntakePayload }
  | { action: "updateStatus"; payload: UpdateStatusPayload }
  | { action: "requestQueueSnapshot"; payload: RequestQueueSnapshotPayload }
  | { action: "ping" };

// ── Server → Client ─────────────────────────────────────────────────

export interface QueueEntryView {
  sessionId: string;
  patientName: string;
  department: Department;
  priority: Priority;
  triageScore: number;
  triageLevel: TriageLevel;
  position: number;
  estimatedWaitMinutes: number;
  status: SessionStatus;
  createdAt: string;
}

export interface ServerMessageMap {
  registered: { role: "patient" | "staff"; connectionId: string };
  intakeAccepted: { sessionId: string; triageScore: number; triageLevel: TriageLevel; status: SessionStatus; position: number; estimatedWaitMinutes: number };
  queueSnapshot: { department: Department; queue: QueueEntryView[] };
  queueUpdated: { department: Department; queue: QueueEntryView[] };
  statusChanged: { sessionId: string; status: SessionStatus };
  pong: Record<string, never>;
  error: { code: string; message: string };
}

export type ServerMessageType = keyof ServerMessageMap;

export interface ServerMessage<T extends ServerMessageType = ServerMessageType> {
  type: T;
  payload: ServerMessageMap[T];
  timestamp: string;
}
