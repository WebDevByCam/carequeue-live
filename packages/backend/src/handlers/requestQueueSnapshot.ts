import type { APIGatewayProxyWebsocketHandlerV2 } from "aws-lambda";
import { getWaitingSessionsByDepartment } from "../lib/dynamo";
import { requestQueueSnapshotSchema } from "../lib/validation";
import { toQueueEntryViews } from "../lib/queue";
import { postToConnection } from "../lib/ws";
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

  const parsed = requestQueueSnapshotSchema.safeParse(
    (body as Record<string, unknown>).payload
  );
  if (!parsed.success) {
    logger.warn("Validation failed: requestQueueSnapshot", {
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

  const { department } = parsed.data;
  const sessions = await getWaitingSessionsByDepartment(department);
  const queue = toQueueEntryViews(sessions);

  logger.info("Queue snapshot requested", { connectionId, department, count: queue.length });

  await postToConnection(connectionId, {
    type: "queueSnapshot",
    payload: { department, queue },
    timestamp: new Date().toISOString(),
  });

  return { statusCode: 200, body: "OK" };
};
