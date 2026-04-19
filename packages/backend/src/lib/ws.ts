import {
  ApiGatewayManagementApiClient,
  PostToConnectionCommand,
  GoneException,
} from "@aws-sdk/client-apigatewaymanagementapi";
import type { ServerMessage, ServerMessageType } from "@carequeue/shared";
import { deleteConnection } from "./dynamo";
import { logger } from "./logger";

let apiClient: ApiGatewayManagementApiClient | null = null;

function getApiClient(): ApiGatewayManagementApiClient {
  if (!apiClient) {
    apiClient = new ApiGatewayManagementApiClient({
      endpoint: process.env.WEBSOCKET_ENDPOINT,
    });
  }
  return apiClient;
}

/**
 * Send a typed message to a single connection.
 * Automatically cleans up stale connections (410 Gone).
 */
export async function postToConnection<T extends ServerMessageType>(
  connectionId: string,
  message: ServerMessage<T>
): Promise<void> {
  try {
    await getApiClient().send(
      new PostToConnectionCommand({
        ConnectionId: connectionId,
        Data: Buffer.from(JSON.stringify(message)),
      })
    );
  } catch (err: unknown) {
    if (err instanceof GoneException) {
      logger.warn("Stale connection, removing", { connectionId });
      await deleteConnection(connectionId);
      return;
    }
    throw err;
  }
}

/**
 * Broadcast a message to multiple connections.
 * Stale connections are removed automatically.
 */
export async function broadcast<T extends ServerMessageType>(
  connectionIds: string[],
  message: ServerMessage<T>
): Promise<void> {
  const results = await Promise.allSettled(
    connectionIds.map((id) => postToConnection(id, message))
  );
  const failures = results.filter((r) => r.status === "rejected");
  if (failures.length > 0) {
    logger.warn("Broadcast had failures", {
      total: connectionIds.length,
      failed: failures.length,
    });
  }
}
