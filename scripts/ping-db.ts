import "../server/env";
import postgres from "postgres";

const sql = postgres(process.env.DATABASE_URL!);
const [row] = await sql`select now() as time, version() as version`;
console.log(row);
await sql.end();