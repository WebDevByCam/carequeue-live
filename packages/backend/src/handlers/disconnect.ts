import type { APIGatewayProxyWebsocketHandlerV2 } from "aws-lambda";
import { deleteConnection } from "../lib/dynamo";
import { logger } from "../lib/logger";

export const handler: APIGatewayProxyWebsocketHandlerV2 = async (event) => {
  const connectionId = event.requestContext.connectionId;
  logger.info("WS disconnect", { connectionId });

  await deleteConnection(connectionId);

  return { statusCode: 200, body: "Disconnected" };
};
