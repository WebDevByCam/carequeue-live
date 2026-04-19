import { z } from "zod";
import { DEPARTMENTS, PRIORITIES, SESSION_STATUSES } from "@carequeue/shared";

export const registerClientSchema = z.object({
  role: z.enum(["patient", "staff"]),
  department: z.enum(DEPARTMENTS).optional(),
  sessionId: z.string().uuid().optional(),
});

export const submitIntakeSchema = z.object({
  patientName: z.string().min(1).max(200),
  department: z.enum(DEPARTMENTS),
  priority: z.enum(PRIORITIES),
  chiefComplaint: z.string().min(1).max(1000),
  age: z.number().int().min(0).max(150),
});

export const updateStatusSchema = z.object({
  sessionId: z.string().uuid(),
  status: z.enum(SESSION_STATUSES),
});

export const requestQueueSnapshotSchema = z.object({
  department: z.enum(DEPARTMENTS),
});
