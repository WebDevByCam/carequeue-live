"use client";

import Card from "@mui/material/Card";
import CardContent from "@mui/material/CardContent";
import Typography from "@mui/material/Typography";
import Box from "@mui/material/Box";
import Button from "@mui/material/Button";
import Stack from "@mui/material/Stack";
import { TriageChip } from "@/components/StatusChips";
import type { TriageLevel, SessionStatus } from "@carequeue/shared";

export interface PatientQueueState {
  sessionId: string;
  triageScore: number;
  triageLevel: TriageLevel;
  status: SessionStatus;
  position: number;
  estimatedWaitMinutes: number;
}

interface QueuePanelProps {
  state: PatientQueueState | null;
  onLeave: () => void;
}

export function QueuePanel({ state, onLeave }: QueuePanelProps) {
  if (!state) {
    return (
      <Typography color="text.secondary" sx={{ py: 4, textAlign: "center" }}>
        Waiting for queue data…
      </Typography>
    );
  }

  return (
    <Card>
      <CardContent>
        <Typography variant="h6" gutterBottom>
          You&apos;re in the queue
        </Typography>

        <Box sx={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: 2, mb: 3 }}>
          <Stat label="Position" value={`#${state.position}`} />
          <Stat label="Est. Wait" value={`${state.estimatedWaitMinutes} min`} />
        </Box>

        <Stack direction="row" spacing={1} sx={{ mb: 3 }}>
          <TriageChip score={state.triageScore} />
        </Stack>

        <Typography variant="caption" color="text.secondary" sx={{ display: "block", mb: 2, wordBreak: "break-all" }}>
          Session: {state.sessionId}
        </Typography>

        <Button variant="outlined" color="error" fullWidth onClick={onLeave}>
          Leave Queue
        </Button>
      </CardContent>
    </Card>
  );
}

function Stat({ label, value }: { label: string; value: string }) {
  return (
    <Box>
      <Typography variant="caption" color="text.secondary">
        {label}
      </Typography>
      <Typography variant="h4">{value}</Typography>
    </Box>
  );
}
