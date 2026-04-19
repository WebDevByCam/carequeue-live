"use client";

import { useState, useCallback } from "react";
import Container from "@mui/material/Container";
import Typography from "@mui/material/Typography";
import Stack from "@mui/material/Stack";
import Alert from "@mui/material/Alert";
import Card from "@mui/material/Card";
import CardContent from "@mui/material/CardContent";
import { useWebSocket } from "@/hooks/useQueue";
import { ConnectionChip } from "@/components/ConnectionChip";
import { IntakeForm } from "@/components/JoinForm";
import { QueuePanel, type PatientQueueState } from "@/components/QueuePanel";
import type { ServerMessage, ServerMessageMap, SubmitIntakePayload } from "@carequeue/shared";

export default function PatientPage() {
  const [queueState, setQueueState] = useState<PatientQueueState | null>(null);
  const [submitted, setSubmitted] = useState(false);

  const onMessage = useCallback((msg: ServerMessage) => {
    switch (msg.type) {
      case "intakeAccepted": {
        const p = msg.payload as ServerMessageMap["intakeAccepted"];
        setQueueState({
          sessionId: p.sessionId,
          triageScore: p.triageScore,
          triageLevel: p.triageLevel,
          status: p.status,
          position: p.position,
          estimatedWaitMinutes: p.estimatedWaitMinutes,
        });
        break;
      }
      case "queueSnapshot":
      case "queueUpdated": {
        const p = msg.payload as ServerMessageMap["queueSnapshot"];
        setQueueState((prev) => {
          if (!prev) return prev;
          const me = p.queue.find((e) => e.sessionId === prev.sessionId);
          if (!me) return null;
          return { ...prev, position: me.position, estimatedWaitMinutes: me.estimatedWaitMinutes };
        });
        break;
      }
      case "statusChanged": {
        const p = msg.payload as ServerMessageMap["statusChanged"];
        if (p.status === "completed" || p.status === "cancelled") {
          setQueueState(null);
          setSubmitted(false);
        }
        break;
      }
    }
  }, []);

  const { status, send, lastError } = useWebSocket({ onMessage });

  // Register as patient once connected
  const registeredRef = useState(false);
  if (status === "connected" && !registeredRef[0]) {
    send({ action: "registerClient", payload: { role: "patient" } });
    registeredRef[1](true);
  }

  const handleSubmit = (data: SubmitIntakePayload) => {
    send({ action: "submitIntake", payload: data });
    setSubmitted(true);
  };

  const handleLeave = () => {
    if (queueState) {
      send({ action: "updateStatus", payload: { sessionId: queueState.sessionId, status: "cancelled" } });
      setQueueState(null);
      setSubmitted(false);
    }
  };

  return (
    <Container maxWidth="sm" sx={{ py: 4 }}>
      <Stack direction="row" justifyContent="space-between" alignItems="center" sx={{ mb: 3 }}>
        <Typography variant="h5">Patient Intake</Typography>
        <ConnectionChip status={status} />
      </Stack>

      {lastError && (
        <Alert severity="error" sx={{ mb: 2 }}>
          {lastError}
        </Alert>
      )}

      {!submitted ? (
        <Card>
          <CardContent>
            <IntakeForm onSubmit={handleSubmit} disabled={status !== "connected"} />
          </CardContent>
        </Card>
      ) : (
        <QueuePanel state={queueState} onLeave={handleLeave} />
      )}
    </Container>
  );
}
