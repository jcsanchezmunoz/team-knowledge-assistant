const fs = require("fs");
const path = require("path");
const { PrismaClient } = require("@prisma/client");

const prisma = new PrismaClient();
const migrationsDir = path.join(__dirname, "migrations");

function splitSql(sql) {
  return sql
    .split(";")
    .map((statement) => statement.trim())
    .filter(Boolean);
}

async function main() {
  await prisma.$executeRawUnsafe(`
    CREATE TABLE IF NOT EXISTS "_local_migrations" (
      "name" TEXT NOT NULL PRIMARY KEY,
      "appliedAt" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP
    )
  `);

  const appliedRows = await prisma.$queryRawUnsafe(`SELECT "name" FROM "_local_migrations"`);
  const applied = new Set(appliedRows.map((row) => row.name));
  const migrations = fs
    .readdirSync(migrationsDir, { withFileTypes: true })
    .filter((entry) => entry.isDirectory())
    .map((entry) => entry.name)
    .sort();

  for (const migration of migrations) {
    if (applied.has(migration)) {
      console.log(`Migración ya aplicada: ${migration}`);
      continue;
    }

    const sqlPath = path.join(migrationsDir, migration, "migration.sql");
    const statements = splitSql(fs.readFileSync(sqlPath, "utf8"));

    console.log(`Aplicando migración: ${migration}`);
    for (const statement of statements) {
      if (/^PRAGMA\s+journal_mode/i.test(statement)) {
        await prisma.$queryRawUnsafe(statement);
      } else {
        await prisma.$executeRawUnsafe(statement);
      }
    }

    await prisma.$executeRawUnsafe(`INSERT INTO "_local_migrations" ("name") VALUES (?)`, migration);
  }

  console.log("Migraciones locales aplicadas.");
}

main()
  .catch((error) => {
    console.error(error);
    process.exit(1);
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
