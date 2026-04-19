import type { APIGatewayProxyWebsocketHandlerV2 } from "aws-lambda";
import { postToConnection } from "../lib/ws";

export const handler: APIGatewayProxyWebsocketHandlerV2 = async (event) => {
  const connectionId = event.requestContext.connectionId;

  await postToConnection(connectionId, {
    type: "pong",
    payload: {},
    timestamp: new Date().toISOString(),
  });

  return { statusCode: 200, body: "OK" };
};
