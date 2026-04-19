import { DynamoDBClient } from "@aws-sdk/client-dynamodb";
import {
  DynamoDBDocumentClient,
  PutCommand,
  GetCommand,
  DeleteCommand,
  UpdateCommand,
  QueryCommand,
} from "@aws-sdk/lib-dynamodb";
import type { ConnectionRecord, QueueSessionRecord } from "@carequeue/shared";

const client = new DynamoDBClient({});
export const dynamo = DynamoDBDocumentClient.from(client, {
  marshallOptions: { removeUndefinedValues: true },
});

export const CONNECTIONS_TABLE = process.env.CONNECTIONS_TABLE!;
export const QUEUE_SESSIONS_TABLE = process.env.QUEUE_SESSIONS_TABLE!;

/** 24-hour TTL from now (epoch seconds) */
export function ttl24h(): number {
  return Math.floor(Date.now() / 1000) + 24 * 60 * 60;
}

// ── Connections ──────────────────────────────────────────────────────

export async function putConnection(record: ConnectionRecord): Promise<void> {
  await dynamo.send(new PutCommand({ TableName: CONNECTIONS_TABLE, Item: record }));
}

export async function getConnection(connectionId: string): Promise<ConnectionRecord | undefined> {
  const res = await dynamo.send(
    new GetCommand({ TableName: CONNECTIONS_TABLE, Key: { connectionId } })
  );
  return res.Item as ConnectionRecord | undefined;
}

export async function deleteConnection(connectionId: string): Promise<void> {
  await dynamo.send(
    new DeleteCommand({ TableName: CONNECTIONS_TABLE, Key: { connectionId } })
  );
}

export async function updateConnection(
  connectionId: string,
  updates: Partial<Pick<ConnectionRecord, "role" | "department">>
): Promise<void> {
  const expressions: string[] = [];
  const names: Record<string, string> = {};
  const values: Record<string, unknown> = {};

  if (updates.role !== undefined) {
    expressions.push("#role = :role");
    names["#role"] = "role";
    values[":role"] = updates.role;
  }
  if (updates.department !== undefined) {
    expressions.push("#dept = :dept");
    names["#dept"] = "department";
    values[":dept"] = updates.department;
  }

  if (expressions.length === 0) return;

  await dynamo.send(
    new UpdateCommand({
      TableName: CONNECTIONS_TABLE,
      Key: { connectionId },
      UpdateExpression: `SET ${expressions.join(", ")}`,
      ExpressionAttributeNames: names,
      ExpressionAttributeValues: values,
    })
  );
}

/** Get all connectionIds (for broadcast). Scans — fine at MVP scale. */
export async function getAllConnectionIds(): Promise<string[]> {
  const { ScanCommand } = await import("@aws-sdk/lib-dynamodb");
  const res = await dynamo.send(
    new ScanCommand({
      TableName: CONNECTIONS_TABLE,
      ProjectionExpression: "connectionId",
    })
  );
  return (res.Items ?? []).map((item) => item.connectionId as string);
}

/** Get all connectionIds in a specific department (for targeted broadcast). */
export async function getConnectionIdsByDepartment(department: string): Promise<string[]> {
  const { ScanCommand } = await import("@aws-sdk/lib-dynamodb");
  const res = await dynamo.send(
    new ScanCommand({
      TableName: CONNECTIONS_TABLE,
      FilterExpression: "department = :dept",
      ExpressionAttributeValues: { ":dept": department },
      ProjectionExpression: "connectionId",
    })
  );
  return (res.Items ?? []).map((item) => item.connectionId as string);
}

// ── Queue Sessions ───────────────────────────────────────────────────

export async function putSession(record: QueueSessionRecord): Promise<void> {
  await dynamo.send(new PutCommand({ TableName: QUEUE_SESSIONS_TABLE, Item: record }));
}

export async function getSession(sessionId: string): Promise<QueueSessionRecord | undefined> {
  const res = await dynamo.send(
    new GetCommand({ TableName: QUEUE_SESSIONS_TABLE, Key: { sessionId } })
  );
  return res.Item as QueueSessionRecord | undefined;
}

export async function updateSessionStatus(
  sessionId: string,
  status: QueueSessionRecord["status"]
): Promise<void> {
  await dynamo.send(
    new UpdateCommand({
      TableName: QUEUE_SESSIONS_TABLE,
      Key: { sessionId },
      UpdateExpression: "SET #s = :status, updatedAt = :now",
      ExpressionAttributeNames: { "#s": "status" },
      ExpressionAttributeValues: {
        ":status": status,
        ":now": new Date().toISOString(),
      },
    })
  );
}

/** Rebind a session to a new WebSocket connection (for patient reconnect). */
export async function updateSessionConnectionId(
  sessionId: string,
  connectionId: string
): Promise<void> {
  await dynamo.send(
    new UpdateCommand({
      TableName: QUEUE_SESSIONS_TABLE,
      Key: { sessionId },
      UpdateExpression: "SET connectionId = :cid, updatedAt = :now",
      ExpressionAttributeValues: {
        ":cid": connectionId,
        ":now": new Date().toISOString(),
      },
    })
  );
}

/**
 * Query waiting sessions in a department, ordered by triage priority.
 * GSI sort key `triageSort` = zero-padded (100 - triageScore) + "#" + createdAt
 *   → lower string = higher urgency, ties broken FIFO.
 */
export async function getWaitingSessionsByDepartment(
  department: string
): Promise<QueueSessionRecord[]> {
  const res = await dynamo.send(
    new QueryCommand({
      TableName: QUEUE_SESSIONS_TABLE,
      IndexName: "department-triage-index",
      KeyConditionExpression: "department = :dept",
      FilterExpression: "#s = :queued",
      ExpressionAttributeNames: { "#s": "status" },
      ExpressionAttributeValues: {
        ":dept": department,
        ":queued": "queued",
      },
    })
  );
  return (res.Items ?? []) as QueueSessionRecord[];
}
