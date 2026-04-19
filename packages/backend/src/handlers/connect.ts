import type { APIGatewayProxyWebsocketHandlerV2 } from "aws-lambda";
import { putConnection, ttl24h } from "../lib/dynamo";
import { logger } from "../lib/logger";

export const handler: APIGatewayProxyWebsocketHandlerV2 = async (event) => {
  const connectionId = event.requestContext.connectionId;
  logger.info("WS connect", { connectionId });

  await putConnection({
    connectionId,
    connectedAt: new Date().toISOString(),
    ttl: ttl24h(),
  });

  return { statusCode: 200, body: "Connected" };
};
