import postgres, { type JSONValue } from "postgres";
import type { AgentEvent } from "@shared/events";

const databaseUrl = process.env.DATABASE_URL;
if (!databaseUrl) throw new Error("DATABASE_URL is not set. Add it to .dev.vars.");

const sql = postgres(databaseUrl, { max: 5, onnotice: () => {} });

export async function ensureEventLog(): Promise<void> {
  await sql`create table if not exists event_log (seq bigserial primary key, data jsonb not null)`;
}

export async function saveEvent(event: AgentEvent): Promise<void> {
  await sql`insert into event_log (data) values (${sql.json(event as JSONValue)})`;
}

export async function loadEvents(): Promise<AgentEvent[]> {
  const rows = await sql<{ data: AgentEvent }[]>`select data from event_log order by seq`;
  return rows.map((row) => row.data);
}

export async function clearEvents(): Promise<void> {
  await sql`truncate event_log`;
}