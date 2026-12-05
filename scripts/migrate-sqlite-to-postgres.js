const path = require("node:path");
const { DatabaseSync } = require("node:sqlite");
const { db, initializeDatabase } = require("../server/database");

async function migrate() {
  const sqlitePath = path.resolve(process.env.FOLIO_DB_PATH || path.join(__dirname, "..", "data", "folio.sqlite"));
  const sqlite = new DatabaseSync(sqlitePath, { readOnly: true });
  try {
    await initializeDatabase();
    const users = sqlite.prepare("SELECT id, display_name, email, password_hash, created_at FROM users").all();
    const resumes = sqlite.prepare("SELECT id, user_id, title, template, form_data, generated_data, cover_letter, created_at, updated_at FROM resumes").all();
    const letters = sqlite.prepare("SELECT id, user_id, title, company, body, created_at, updated_at FROM cover_letters").all();
    const client = await db.connect();
    try {
      await client.query("BEGIN");
      for (const row of users) {
        await client.query(
          "INSERT INTO users (id, display_name, email, password_hash, created_at) VALUES ($1, $2, $3, $4, $5) ON CONFLICT DO NOTHING",
          [row.id, row.display_name, row.email.toLowerCase(), row.password_hash, row.created_at],
        );
      }
      for (const row of resumes) {
        await client.query(
          "INSERT INTO resumes (id, user_id, title, template, form_data, generated_data, cover_letter, created_at, updated_at) VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9) ON CONFLICT DO NOTHING",
          [row.id, row.user_id, row.title, row.template, row.form_data, row.generated_data, row.cover_letter, row.created_at, row.updated_at],
        );
      }
      for (const row of letters) {
        await client.query(
          "INSERT INTO cover_letters (id, user_id, title, company, body, created_at, updated_at) VALUES ($1, $2, $3, $4, $5, $6, $7) ON CONFLICT DO NOTHING",
          [row.id, row.user_id, row.title, row.company, row.body, row.created_at, row.updated_at],
        );
      }
      await client.query("COMMIT");
    } catch (error) {
      await client.query("ROLLBACK");
      throw error;
    } finally {
      client.release();
    }
    console.log(`Migration complete: ${users.length} accounts, ${resumes.length} resumes, ${letters.length} cover letters read from SQLite.`);
    console.log("Existing SQLite data was retained. You can run this command again safely; rows already in Postgres are skipped.");
    console.log("Sessions were not copied, so users will sign in again on the deployed site.");
  } finally {
    sqlite.close();
    await db.end();
  }
}

migrate().catch((error) => {
  console.error("Migration failed:", error.message);
  db.end().finally(() => process.exit(1));
});
