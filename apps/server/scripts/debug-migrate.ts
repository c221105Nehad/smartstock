
import "dotenv/config";

import { Pool } from "pg";
import { drizzle } from "drizzle-orm/node-postgres";
import { migrate } from "drizzle-orm/node-postgres/migrator";

const databaseUrl = process.env.DATABASE_URL;

if (!databaseUrl) {
  throw new Error("DATABASE_URL is missing");
}

const pool = new Pool({
  connectionString: databaseUrl,
  max: 1,
});

async function runMigration() {
  try {
    const db = drizzle(pool);

    console.log("Starting SmartStock database migration...");

    await migrate(db, {
      migrationsFolder: "./drizzle",
      migrationsSchema: "public",
      migrationsTable: "__drizzle_migrations",
    });

    console.log("SmartStock migrations completed successfully!");
  } catch (error) {
    console.error("\nDATABASE MIGRATION FAILED:");

    if (error instanceof Error) {
      console.error(error.message);
      console.error(error.stack);
    } else {
      console.error(error);
    }

    process.exitCode = 1;
  } finally {
    await pool.end();
  }
}

await runMigration();
