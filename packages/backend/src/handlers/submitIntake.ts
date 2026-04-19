import type { APIGatewayProxyWebsocketHandlerV2 } from "aws-lambda";
import { v4 as uuidv4 } from "uuid";
import {
  putSession,
  ttl24h,
  getWaitingSessionsByDepartment,
  getConnectionIdsByDepartment,
} from "../lib/dynamo";
import { submitIntakeSchema } from "../lib/validation";
import { computeTriageScore, buildTriageSort, triageLevelFromScore } from "../lib/triage";
import { toQueueEntryViews } from "../lib/queue";
import { postToConnection, broadcast } from "../lib/ws";
import { logger } from "../lib/logger";
import { AVG_MINUTES_PER_PATIENT } from "@carequeue/shared";
import type { QueueSessionRecord } from "@carequeue/shared";

export const handler: APIGatewayProxyWebsocketHandlerV2 = async (event) => {
  const connectionId = event.requestContext.connectionId;

  let body: unknown;
  try {
    body = JSON.parse(event.body || "{}");
  } catch {
    await postToConnection(connectionId, {
      type: "error",
      payload: { code: "INVALID_JSON", message: "Could not parse message body" },
      timestamp: new Date().toISOString(),
    });
    return { statusCode: 400, body: "Bad request" };
  }

  const parsed = submitIntakeSchema.safeParse((body as Record<string, unknown>).payload);
  if (!parsed.success) {
    logger.warn("Validation failed: submitIntake", {
      connectionId,
      errors: parsed.error.flatten().fieldErrors,
    });
    await postToConnection(connectionId, {
      type: "error",
      payload: { code: "VALIDATION_ERROR", message: parsed.error.message },
      timestamp: new Date().toISOString(),
    });
    return { statusCode: 400, body: "Validation error" };
  }

  const { patientName, department, priority, chiefComplaint, age } = parsed.data;
  const now = new Date().toISOString();
  const sessionId = uuidv4();
  const triageScore = computeTriageScore(priority, age, chiefComplaint);
  const triageSort = buildTriageSort(triageScore, now);

  const session: QueueSessionRecord = {
    sessionId,
    connectionId,
    department,
    patientName,
    priority,
    chiefComplaint,
    age,
    triageScore,
    triageSort,
    status: "queued",
    createdAt: now,
    updatedAt: now,
    ttl: ttl24h(),
  };

  await putSession(session);
  logger.info("Intake submitted", { sessionId, department, triageScore, connectionId });

  // Fetch the updated queue to determine position
  const queue = await getWaitingSessionsByDepartment(department);
  const views = toQueueEntryViews(queue);
  const myEntry = views.find((v) => v.sessionId === sessionId);
  const position = myEntry?.position ?? views.length;

  // Respond to the submitter
  await postToConnection(connectionId, {
    type: "intakeAccepted",
    payload: {
      sessionId,
      triageScore,
      triageLevel: triageLevelFromScore(triageScore),
      status: "queued" as const,
      position,
      estimatedWaitMinutes: position * AVG_MINUTES_PER_PATIENT,
    },
    timestamp: now,
  });

  // Broadcast updated queue to everyone in this department
  const departmentConnections = await getConnectionIdsByDepartment(department);
  await broadcast(departmentConnections, {
    type: "queueUpdated",
    payload: { department, queue: views },
    timestamp: now,
  });

  return { statusCode: 200, body: "OK" };
};
