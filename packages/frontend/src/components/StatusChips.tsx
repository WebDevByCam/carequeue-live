"use client";

import Chip from "@mui/material/Chip";
import type { Priority, SessionStatus } from "@carequeue/shared";

const PRIORITY_COLORS: Record<Priority, "error" | "warning" | "info"> = {
  urgent: "error",
  normal: "warning",
  low: "info",
};

export function PriorityChip({ priority }: { priority: Priority }) {
  return (
    <Chip
      label={priority.charAt(0).toUpperCase() + priority.slice(1)}
      color={PRIORITY_COLORS[priority]}
      size="small"
    />
  );
}

const STATUS_COLORS: Record<SessionStatus, "warning" | "info" | "success" | "default" | "error" | "secondary"> = {
  queued: "warning",
  reviewing: "info",
  booked: "secondary",
  escalated: "error",
  completed: "success",
  cancelled: "default",
};

const STATUS_LABELS: Record<SessionStatus, string> = {
  queued: "Queued",
  reviewing: "Reviewing",
  booked: "Booked",
  escalated: "Escalated",
  completed: "Completed",
  cancelled: "Cancelled",
};

export function StatusChip({ status }: { status: SessionStatus }) {
  return (
    <Chip
      label={STATUS_LABELS[status]}
      color={STATUS_COLORS[status]}
      size="small"
      variant="outlined"
    />
  );
}

export function TriageChip({ score }: { score: number }) {
  const color = score >= 60 ? "error" : score >= 30 ? "warning" : "default";
  return <Chip label={`Triage: ${score}`} color={color} size="small" variant="filled" />;
}
