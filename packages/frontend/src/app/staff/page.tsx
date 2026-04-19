"use client";

import { useState, useCallback } from "react";
import Container from "@mui/material/Container";
import Typography from "@mui/material/Typography";
import Stack from "@mui/material/Stack";
import Alert from "@mui/material/Alert";
import TextField from "@mui/material/TextField";
import MenuItem from "@mui/material/MenuItem";
import Table from "@mui/material/Table";
import TableBody from "@mui/material/TableBody";
import TableCell from "@mui/material/TableCell";
import TableContainer from "@mui/material/TableContainer";
import TableHead from "@mui/material/TableHead";
import TableRow from "@mui/material/TableRow";
import Paper from "@mui/material/Paper";
import Button from "@mui/material/Button";
import Box from "@mui/material/Box";
import { useWebSocket } from "@/hooks/useQueue";
import { ConnectionChip } from "@/components/ConnectionChip";
import { PriorityChip, StatusChip, TriageChip } from "@/components/StatusChips";
import type {
  ServerMessage,
  ServerMessageMap,
  QueueEntryView,
  Department,
  SessionStatus,
} from "@carequeue/shared";
import { DEPARTMENTS } from "@carequeue/shared";

export default function StaffPage() {
  const [department, setDepartment] = useState<Department>("general");
  const [queue, setQueue] = useState<QueueEntryView[]>([]);
  const [snapshotRequested, setSnapshotRequested] = useState(false);

  const onMessage = useCallback((msg: ServerMessage) => {
    switch (msg.type) {
      case "queueSnapshot":
      case "queueUpdated": {
        const p = msg.payload as ServerMessageMap["queueSnapshot"];
        setQueue(p.queue);
        break;
      }
      case "statusChanged":
        // The next queueUpdated broadcast will refresh the table
        break;
    }
  }, []);

  const { status, send, lastError } = useWebSocket({ onMessage });

  // Register as staff + request snapshot once connected
  const registeredRef = useState(false);
  if (status === "connected" && !registeredRef[0]) {
    send({ action: "registerClient", payload: { role: "staff", department } });
    send({ action: "requestQueueSnapshot", payload: { department } });
    registeredRef[1](true);
    setSnapshotRequested(true);
  }

  const handleDepartmentChange = (dept: Department) => {
    setDepartment(dept);
    setQueue([]);
    if (status === "connected") {
      send({ action: "registerClient", payload: { role: "staff", department: dept } });
      send({ action: "requestQueueSnapshot", payload: { department: dept } });
    }
  };

  const handleStatusUpdate = (sessionId: string, newStatus: SessionStatus) => {
    send({ action: "updateStatus", payload: { sessionId, status: newStatus } });
  };

  const handleRefresh = () => {
    if (status === "connected") {
      send({ action: "requestQueueSnapshot", payload: { department } });
    }
  };

  return (
    <Container maxWidth="lg" sx={{ py: 4 }}>
      <Stack direction="row" justifyContent="space-between" alignItems="center" sx={{ mb: 3 }}>
        <Typography variant="h5">Staff Dashboard</Typography>
        <ConnectionChip status={status} />
      </Stack>

      {lastError && (
        <Alert severity="error" sx={{ mb: 2 }}>
          {lastError}
        </Alert>
      )}

      <Stack direction="row" spacing={2} sx={{ mb: 3 }} alignItems="center">
        <TextField
          label="Department"
          select
          value={department}
          onChange={(e) => handleDepartmentChange(e.target.value as Department)}
          size="small"
          sx={{ minWidth: 200 }}
        >
          {DEPARTMENTS.map((d) => (
            <MenuItem key={d} value={d}>
              {d.charAt(0).toUpperCase() + d.slice(1)}
            </MenuItem>
          ))}
        </TextField>
        <Button variant="outlined" size="small" onClick={handleRefresh} disabled={status !== "connected"}>
          Refresh
        </Button>
        <Typography variant="body2" color="text.secondary">
          {queue.length} patient{queue.length !== 1 ? "s" : ""} in queue
        </Typography>
      </Stack>

      <TableContainer component={Paper} variant="outlined">
        <Table size="small">
          <TableHead>
            <TableRow>
              <TableCell>#</TableCell>
              <TableCell>Patient</TableCell>
              <TableCell>Age</TableCell>
              <TableCell>Priority</TableCell>
              <TableCell>Triage</TableCell>
              <TableCell>Status</TableCell>
              <TableCell>Wait (min)</TableCell>
              <TableCell>Joined</TableCell>
              <TableCell>Actions</TableCell>
            </TableRow>
          </TableHead>
          <TableBody>
            {queue.length === 0 ? (
              <TableRow>
                <TableCell colSpan={9} align="center" sx={{ py: 4 }}>
                  <Typography color="text.secondary">
                    {snapshotRequested ? "No patients in queue" : "Connecting…"}
                  </Typography>
                </TableCell>
              </TableRow>
            ) : (
              queue.map((entry) => (
                <QueueRow
                  key={entry.sessionId}
                  entry={entry}
                  onStatusUpdate={handleStatusUpdate}
                />
              ))
            )}
          </TableBody>
        </Table>
      </TableContainer>
    </Container>
  );
}

// ── Row component ────────────────────────────────────────────────────

function QueueRow({
  entry,
  onStatusUpdate,
}: {
  entry: QueueEntryView;
  onStatusUpdate: (sessionId: string, status: SessionStatus) => void;
}) {
  const joinedAt = new Date(entry.createdAt).toLocaleTimeString();

  return (
    <TableRow hover>
      <TableCell>{entry.position}</TableCell>
      <TableCell>{entry.patientName}</TableCell>
      <TableCell>{/* age not in QueueEntryView — shows triage instead */}—</TableCell>
      <TableCell>
        <PriorityChip priority={entry.priority} />
      </TableCell>
      <TableCell>
        <TriageChip score={entry.triageScore} />
      </TableCell>
      <TableCell>
        <StatusChip status={entry.status} />
      </TableCell>
      <TableCell>{entry.estimatedWaitMinutes}</TableCell>
      <TableCell>{joinedAt}</TableCell>
      <TableCell>
        <Box sx={{ display: "flex", gap: 0.5 }}>
          {entry.status === "queued" && (
            <Button
              size="small"
              variant="contained"
              color="primary"
              onClick={() => onStatusUpdate(entry.sessionId, "reviewing")}
            >
              Review
            </Button>
          )}
          {entry.status === "reviewing" && (
            <>
              <Button
                size="small"
                variant="contained"
                color="success"
                onClick={() => onStatusUpdate(entry.sessionId, "booked")}
              >
                Book
              </Button>
              <Button
                size="small"
                variant="contained"
                color="warning"
                onClick={() => onStatusUpdate(entry.sessionId, "escalated")}
              >
                Escalate
              </Button>
            </>
          )}
          {(entry.status === "booked" || entry.status === "escalated") && (
            <Button
              size="small"
              variant="contained"
              color="success"
              onClick={() => onStatusUpdate(entry.sessionId, "completed")}
            >
              Complete
            </Button>
          )}
          {entry.status !== "completed" && entry.status !== "cancelled" && (
            <Button
              size="small"
              variant="outlined"
              color="error"
              onClick={() => onStatusUpdate(entry.sessionId, "cancelled")}
            >
              Cancel
            </Button>
          )}
        </Box>
      </TableCell>
    </TableRow>
  );
}
