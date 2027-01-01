import { sql } from "bun";

console.log(
    await sql`select table_name from information_schema.tables where table_schema = 'public'`,
);
process.exit(0);
