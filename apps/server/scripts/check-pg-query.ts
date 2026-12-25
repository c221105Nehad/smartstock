import "dotenv/config";
import { Pool } from "pg";

const databaseUrl = process.env.DATABASE_URL;

if (!databaseUrl) {
  throw new Error("DATABASE_URL is missing");
}

const pool = new Pool({
  connectionString: databaseUrl,
  max: 1,
});

async function checkDatabase() {
  try {
    const connectionInfo = new URL(databaseUrl);

    console.log("Connection target:", {
      host: connectionInfo.hostname,
      port: connectionInfo.port,
      database: connectionInfo.pathname,
      username: connectionInfo.username,
    });

    const result = await pool.query(`
      SELECT
        current_database() AS database_name,
        current_user AS database_user,
        current_schema() AS current_schema,
        inet_server_port() AS server_port,
        has_database_privilege(
          current_user,
          current_database(),
          'CREATE'
        ) AS database_create,
        has_schema_privilege(
          current_user,
          'public',
          'CREATE'
        ) AS schema_create;
    `);

    console.log("\nDatabase information:");
    console.table(result.rows);

    console.log("\nTesting the exact Drizzle query...");

    await pool.query('CREATE SCHEMA IF NOT EXISTS "public"');

    console.log("SUCCESS: PostgreSQL accepted the query.");
  } catch (error) {
    const pgError = error as {
      message?: string;
      code?: string;
      severity?: string;
      detail?: string;
      hint?: string;
      schema?: string;
      routine?: string;
    };

    console.error("\nPOSTGRESQL QUERY FAILED:");
    console.error("Message:", pgError.message);
    console.error("Code:", pgError.code);
    console.error("Severity:", pgError.severity);
    console.error("Detail:", pgError.detail);
    console.error("Hint:", pgError.hint);
    console.error("Schema:", pgError.schema);
    console.error("Routine:", pgError.routine);
  } finally {
    await pool.end();
  }
}

await checkDatabase();
