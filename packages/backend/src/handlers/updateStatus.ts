import type { APIGatewayProxyWebsocketHandlerV2 } from "aws-lambda";
import {
  getSession,
  updateSessionStatus,
  getWaitingSessionsByDepartment,
  getConnectionIdsByDepartment,
} from "../lib/dynamo";
import { updateStatusSchema } from "../lib/validation";
import { toQueueEntryViews } from "../lib/queue";
import { postToConnection, broadcast } from "../lib/ws";
import { logger } from "../lib/logger";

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

  const parsed = updateStatusSchema.safeParse((body as Record<string, unknown>).payload);
  if (!parsed.success) {
    logger.warn("Validation failed: updateStatus", {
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

  const { sessionId, status } = parsed.data;

  // Verify session exists
  const session = await getSession(sessionId);
  if (!session) {
    await postToConnection(connectionId, {
      type: "error",
      payload: { code: "NOT_FOUND", message: `Session ${sessionId} not found` },
      timestamp: new Date().toISOString(),
    });
    return { statusCode: 404, body: "Not found" };
  }

  await updateSessionStatus(sessionId, status);
  logger.info("Status updated", { sessionId, status, connectionId });

  // Confirm to the caller
  await postToConnection(connectionId, {
    type: "statusChanged",
    payload: { sessionId, status },
    timestamp: new Date().toISOString(),
  });

  // Broadcast updated queue to the department
  const queue = await getWaitingSessionsByDepartment(session.department);
  const views = toQueueEntryViews(queue);
  const departmentConnections = await getConnectionIdsByDepartment(session.department);
  await broadcast(departmentConnections, {
    type: "queueUpdated",
    payload: { department: session.department, queue: views },
    timestamp: new Date().toISOString(),
  });

  return { statusCode: 200, body: "OK" };
};
