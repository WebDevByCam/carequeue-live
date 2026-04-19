import type { APIGatewayProxyWebsocketHandlerV2 } from "aws-lambda";
import { postToConnection } from "../lib/ws";
import { logger } from "../lib/logger";

export const handler: APIGatewayProxyWebsocketHandlerV2 = async (event) => {
  const connectionId = event.requestContext.connectionId;
  const routeKey = event.requestContext.routeKey;
  logger.warn("Unknown route", { connectionId, routeKey });

  await postToConnection(connectionId, {
    type: "error",
    payload: { code: "UNKNOWN_ROUTE", message: `No handler for route: ${routeKey}` },
    timestamp: new Date().toISOString(),
  });

  return { statusCode: 200, body: "OK" };
};
