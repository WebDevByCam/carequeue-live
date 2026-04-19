import type { APIGatewayProxyWebsocketHandlerV2 } from "aws-lambda";
import { updateConnection, getSession, updateSessionConnectionId } from "../lib/dynamo";
import { registerClientSchema } from "../lib/validation";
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

  const parsed = registerClientSchema.safeParse((body as Record<string, unknown>).payload);
  if (!parsed.success) {
    logger.warn("Validation failed: registerClient", {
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

  const { role, department, sessionId } = parsed.data;
  await updateConnection(connectionId, { role, department });

  // If a sessionId is provided, rebind the session to this new connection
  if (sessionId) {
    const session = await getSession(sessionId);
    if (session && session.status === "queued") {
      await updateSessionConnectionId(sessionId, connectionId);
      logger.info("Session rebound", { sessionId, connectionId });
    }
  }

  logger.info("Client registered", { connectionId, role, department, sessionId });

  await postToConnection(connectionId, {
    type: "registered",
    payload: { role, connectionId },
    timestamp: new Date().toISOString(),
  });

  return { statusCode: 200, body: "OK" };
};
