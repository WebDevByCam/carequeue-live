/**
 * Build a QueueEntryView[] from raw DynamoDB session records.
 * Records are already sorted by triageSort from the GSI query,
 * so position = array index + 1.
 */

import type { QueueSessionRecord, QueueEntryView } from "@carequeue/shared";
import { AVG_MINUTES_PER_PATIENT } from "@carequeue/shared";
import { triageLevelFromScore } from "./triage";

export function toQueueEntryViews(sessions: QueueSessionRecord[]): QueueEntryView[] {
  return sessions.map((s, idx) => ({
    sessionId: s.sessionId,
    patientName: s.patientName,
    department: s.department,
    priority: s.priority,
    triageScore: s.triageScore,
    triageLevel: triageLevelFromScore(s.triageScore),
    position: idx + 1,
    estimatedWaitMinutes: (idx + 1) * AVG_MINUTES_PER_PATIENT,
    status: s.status,
    createdAt: s.createdAt,
  }));
}
