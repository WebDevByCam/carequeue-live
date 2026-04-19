"use client";

import { useState } from "react";
import Box from "@mui/material/Box";
import TextField from "@mui/material/TextField";
import MenuItem from "@mui/material/MenuItem";
import Button from "@mui/material/Button";
import type { SubmitIntakePayload } from "@carequeue/shared";
import { DEPARTMENTS, PRIORITIES } from "@carequeue/shared";

interface IntakeFormProps {
  onSubmit: (data: SubmitIntakePayload) => void;
  disabled: boolean;
}

export function IntakeForm({ onSubmit, disabled }: IntakeFormProps) {
  const [patientName, setPatientName] = useState("");
  const [age, setAge] = useState("");
  const [department, setDepartment] = useState<SubmitIntakePayload["department"]>("general");
  const [priority, setPriority] = useState<SubmitIntakePayload["priority"]>("normal");
  const [chiefComplaint, setChiefComplaint] = useState("");

  const valid = patientName.trim() && age && parseInt(age, 10) >= 0 && chiefComplaint.trim();

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    onSubmit({ patientName, age: parseInt(age, 10), department, priority, chiefComplaint });
  };

  return (
    <Box component="form" onSubmit={handleSubmit} sx={{ display: "flex", flexDirection: "column", gap: 2.5 }}>
      <TextField
        label="Patient Name"
        value={patientName}
        onChange={(e) => setPatientName(e.target.value)}
        required
        fullWidth
        size="small"
      />
      <TextField
        label="Age"
        type="number"
        value={age}
        onChange={(e) => setAge(e.target.value)}
        required
        fullWidth
        size="small"
        slotProps={{ htmlInput: { min: 0, max: 150 } }}
      />
      <TextField
        label="Department"
        select
        value={department}
        onChange={(e) => setDepartment(e.target.value as SubmitIntakePayload["department"])}
        fullWidth
        size="small"
      >
        {DEPARTMENTS.map((d) => (
          <MenuItem key={d} value={d}>
            {d.charAt(0).toUpperCase() + d.slice(1)}
          </MenuItem>
        ))}
      </TextField>
      <TextField
        label="Priority"
        select
        value={priority}
        onChange={(e) => setPriority(e.target.value as SubmitIntakePayload["priority"])}
        fullWidth
        size="small"
      >
        {PRIORITIES.map((p) => (
          <MenuItem key={p} value={p}>
            {p.charAt(0).toUpperCase() + p.slice(1)}
          </MenuItem>
        ))}
      </TextField>
      <TextField
        label="Chief Complaint"
        value={chiefComplaint}
        onChange={(e) => setChiefComplaint(e.target.value)}
        required
        fullWidth
        multiline
        rows={3}
        size="small"
        placeholder="Describe your concern…"
      />
      <Button
        type="submit"
        variant="contained"
        size="large"
        disabled={disabled || !valid}
        fullWidth
      >
        Join Queue
      </Button>
    </Box>
  );
}
