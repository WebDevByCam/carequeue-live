"use client";

import Chip from "@mui/material/Chip";
import type { WsStatus } from "@/hooks/useQueue";

const STATUS_CONFIG: Record<WsStatus, { label: string; color: "success" | "warning" | "error" | "default" }> = {
  connected: { label: "Connected", color: "success" },
  connecting: { label: "Connecting…", color: "warning" },
  disconnected: { label: "Disconnected", color: "default" },
  error: { label: "Error", color: "error" },
};

export function ConnectionChip({ status }: { status: WsStatus }) {
  const cfg = STATUS_CONFIG[status];
  return <Chip label={cfg.label} color={cfg.color} size="small" variant="outlined" />;
}
